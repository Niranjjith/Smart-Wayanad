import CortexPhotoReport from '../models/CortexPhotoReport.js';
import mongoose from 'mongoose';
import CortexDocument from '../models/CortexDocument.js';
import Location from '../models/Location.js';
import {metrics} from '../services/cortexMetrics.js';
import {ollama,civicAnswer} from '../services/cortex.js';
import express from 'express';
import {requireAdmin} from '../middleware/adminMiddleware.js';
import Alert from '../models/Alert.js';
import CortexReview from '../models/CortexReview.js';
import {assessAlert} from '../services/cortexCore.js';
import {generate,model} from '../services/cortex.js';
import {recordAdminActivity} from '../services/adminActivity.js';
const router=express.Router();
router.use(requireAdmin);
router.get('/incidents',async(req,res)=>{try{
 const alerts=await Alert.find({status:{$nin:['resolved','closed','completed']},source:'user'}).sort({createdAt:-1}).limit(100).select('message alertType priority status location createdAt').lean();
 const reviews=await CortexReview.find({alertId:{$in:alerts.map(a=>a._id)}}).sort({createdAt:-1}).select('alertId decision note createdAt').lean();
 res.json({model:model(),incidents:alerts.map(a=>({_id:a._id,message:a.message,alertType:a.alertType,status:a.status,createdAt:a.createdAt,assessment:assessAlert(a),review:reviews.find(r=>String(r.alertId)===String(a._id))||null})).sort((a,b)=>Number(b.assessment.priority==='urgent review')-Number(a.assessment.priority==='urgent review'))});
 }catch{res.status(500).json({message:'Unable to load incidents'});}});
router.post('/incidents/:id/analyze',async(req,res)=>{try{
 const a=await Alert.findById(req.params.id).select('alertType priority status location').lean();if(!a)return res.sendStatus(404);
 const assessment=assessAlert(a);
 // Only structured fields, no citizen identifiers or raw GPS, go to model.
 const result=await generate('Summarize the supplied incident assessment for an administrator. Never downgrade urgency, diagnose, predict hazards or claim dispatch. Suggest verification questions only. Return JSON {summary:string,questions:string[]}.',{type:a.alertType,status:a.status,assessment});
 const at=new Date();
 const updated=await Alert.findByIdAndUpdate(a._id,{$push:{workflowEvents:{$each:[{stage:'llama_advisory',status:'completed',at,detail:'Advisory summary and verification questions generated.'}],$slice:-200}}},{new:true,runValidators:true});
 if(!updated)return res.sendStatus(404);
 await recordAdminActivity(req.admin._id,'sos_ai_assessed',a._id,'Llama advisory assessment');
 res.json({assessment,summary:typeof result.summary==='string'?result.summary.slice(0,1500):'',questions:Array.isArray(result.questions)?result.questions.filter(x=>typeof x==='string').slice(0,5):[],mode:'llama-advisory'});
 }catch{res.status(503).json({message:'AI unavailable; use the rule-based assessment and existing SOS workflow.'});}});
router.post('/incidents/:id/review',async(req,res)=>{try{
 const {decision,note=''}=req.body;if(!['confirmed','needs_information','incorrect'].includes(decision)||typeof note!=='string'||note.length>1000)return res.sendStatus(400);
 if(!await Alert.exists({_id:req.params.id}))return res.sendStatus(404);
 const review=await CortexReview.create({alertId:req.params.id,adminId:req.admin._id,decision,note:note.trim()});
 await recordAdminActivity(req.admin._id,'sos_review_recorded',req.params.id,`Review: ${decision}`);
 res.status(201).json(review);
 }catch{res.status(400).json({message:'Unable to save review'});}});
router.get('/health',async(req,res)=>{let ollamaOnline=false,models=[];try{const r=await fetch((process.env.OLLAMA_URL||'http://127.0.0.1:11434').replace(/\/$/,'')+'/api/tags',{signal:AbortSignal.timeout(3000)});if(r.ok){ollamaOnline=true;models=(await r.json()).models.map(x=>x.name);}}catch{}res.json({database:mongoose.connection.readyState===1,ollamaOnline,models,configured:model(),metrics:metrics()});});
router.get('/documents',async(req,res)=>{try{res.json(await CortexDocument.find().select('-text').sort({createdAt:-1}).limit(100).lean());}catch{res.sendStatus(500);}});
router.post('/documents',async(req,res)=>{try{const {title,text,expiresAt}=req.body;if(typeof title!=='string'||!title.trim()||typeof text!=='string'||!text.trim()||!Number.isFinite(Date.parse(expiresAt))||Date.parse(expiresAt)<=Date.now())return res.sendStatus(400);const document=await CortexDocument.create({title,text,expiresAt});await recordAdminActivity(req.admin._id,"knowledge_uploaded",document._id,document.title);res.status(201).json(document);}catch{res.sendStatus(400);}});
router.delete('/documents/:id',async(req,res)=>{try{await CortexDocument.findByIdAndUpdate(req.params.id,{active:false});res.sendStatus(204);}catch{res.sendStatus(400);}});
router.get('/map',async(req,res)=>{try{const [alerts,places]=await Promise.all([Alert.find({source:'user','location.coordinates.1':{$exists:true}}).select('location alertType status createdAt').limit(200).lean(),Location.find({verified:true,isActive:true,latitude:{$ne:null},longitude:{$ne:null}}).select('name type latitude longitude').limit(300).lean()]);res.json({alerts,places});}catch{res.sendStatus(500);}});
router.get('/incidents/:id/timeline',async(req,res)=>{try{
 const a=await Alert.findById(req.params.id).select('createdAt timeline workflowEvents').lean();if(!a)return res.sendStatus(404);
 const reviews=await CortexReview.find({alertId:a._id}).sort({createdAt:1}).select('decision note createdAt').lean();
 const events=[
  ...(a.timeline||[]).map(e=>({at:e.at,label:e.type==='submitted'?'Report received':String(e.type||'Incident update').replaceAll('_',' '),note:e.note||''})),
  ...(a.workflowEvents||[]).map(e=>({at:e.at,label:`${e.stage||'Workflow'}: ${e.status||'recorded'}`,note:e.detail||''})),
  ...reviews.map(r=>({at:r.createdAt,label:'Human review: '+r.decision,note:r.note||''})),
 ].filter(e=>e.at).sort((left,right)=>new Date(left.at)-new Date(right.at));
 if(!events.length)events.push({at:a.createdAt,label:'Report received',note:''});
 res.json(events);
 }catch{res.status(400).json({message:'Unable to load incident timeline'});}});
router.post('/inspect',async(req,res)=>{if(typeof req.body.message!=='string'||req.body.message.length>2000||!req.body.message.trim())return res.sendStatus(400);try{const start=Date.now(),answer=await civicAnswer(req.body.message);res.json({...answer,elapsedMs:Date.now()-start,workflow:[{stage:'Input validated'},{stage:'Processing outcome',detail:answer.mode},{stage:'Returned evidence',detail:String(answer.sources.length)},{stage:'Decision',detail:answer.needsReview?'Human verification needed':'Answer returned'}]});}catch{res.sendStatus(503);}});
router.get('/photo-reports',async(req,res)=>{try{res.json(await CortexPhotoReport.find().sort({createdAt:-1}).limit(100).lean());}catch{res.sendStatus(500);}});
router.patch('/photo-reports/:id',async(req,res)=>{try{if(!['verified','dismissed'].includes(req.body.status))return res.sendStatus(400);const r=await CortexPhotoReport.findByIdAndUpdate(req.params.id,{status:req.body.status},{new:true});if(!r)return res.sendStatus(404);res.json(r);}catch{res.sendStatus(400);}});
export default router;
