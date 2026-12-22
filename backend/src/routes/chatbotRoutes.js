import express from "express";
import { chatbotReply, getChatAnalytics } from "../controllers/chatbotController.js";
import {requireAdmin} from "../middleware/adminMiddleware.js";
const router = express.Router();
let active=0;
router.post("/", (req,res,next)=>{if(active>=3)return res.status(429).json({error:true,message:"Assistant busy; retry shortly."});active++;let released=false;const release=()=>{if(!released){released=true;active--;}};res.once("finish",release);res.once("close",release);next();});

router.post("/", chatbotReply);
router.get("/analytics", requireAdmin, getChatAnalytics);

export default router;
