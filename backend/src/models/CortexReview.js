import mongoose from 'mongoose';
const schema=new mongoose.Schema({alertId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},adminId:{type:mongoose.Schema.Types.ObjectId,required:true},decision:{type:String,enum:['confirmed','needs_information','incorrect'],required:true},note:{type:String,maxlength:1000,default:''}},{timestamps:true});
export default mongoose.model('CortexReview',schema);
