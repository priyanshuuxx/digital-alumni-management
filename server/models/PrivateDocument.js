import mongoose from 'mongoose';
export default mongoose.model('PrivateDocument',new mongoose.Schema({
  owner:{type:mongoose.Schema.Types.ObjectId,required:true}, kind:{type:String,enum:['resume','verification'],required:true}, bytes:{type:Buffer,required:true}
},{timestamps:true}).index({owner:1,kind:1},{unique:true}));
