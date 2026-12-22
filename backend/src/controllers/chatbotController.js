import {record} from '../services/cortexMetrics.js';
import Chat from "../models/Chat.js";
import {civicAnswer} from "../services/cortex.js";
export const chatbotReply = async (req,res) => {
 const {message}=req.body;
 if(typeof message!=="string" || !message.trim() || message.length>2000) return res.status(400).json({error:true,message:"Enter a message of 1–2000 characters"});
 try {
 const started=Date.now();
 const answer=await civicAnswer(message.trim());
 record(answer.mode,Date.now()-started);
 answer.workflow=[{stage:"Input",detail:"Validated message"},{stage:"Retrieval / safety",detail:answer.mode},{stage:"Evidence",detail:`${answer.sources.length} returned sources`},{stage:"Decision",detail:answer.needsReview?"Verification required":"Answer returned"}];
 // Opt-in logging only; do not trust client-supplied identity.
 if(process.env.CORTEX_LOG_CHATS === 'true') await Chat.create({user:'Guest',message,response:answer.reply,intent:answer.intent,confidence:0}).catch(()=>{});
 res.json(answer);
 }catch{res.status(503).json({error:true,message:"Assistant unavailable. Use the app services directly."});}
};

// 📊 Get Chat Analytics
export const getChatAnalytics = async (req, res) => {
  try {
    const totalChats = await Chat.countDocuments();
    const intents = await Chat.aggregate([
      { $group: { _id: "$intent", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    
    res.json({
      totalChats,
      intents,
      popularQueries: await Chat.aggregate([
        { $group: { _id: "$message", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
