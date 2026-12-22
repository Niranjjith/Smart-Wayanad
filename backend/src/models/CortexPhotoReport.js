import mongoose from 'mongoose';
export default mongoose.model('CortexPhotoReport',new mongoose.Schema({category:{type:String,enum:['pothole','waste','flooding','fallen_tree','other','unclear'],required:true},description:{type:String,required:true,maxlength:800},status:{type:String,default:'pending review'}},{timestamps:true}));
