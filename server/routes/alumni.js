import { Router } from 'express';
import Alumni from '../models/Alumni.js';
import User from '../models/User.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
const editableFields = ['name', 'email', 'enrollmentNumber', 'department', 'role', 'company', 'graduationYear', 'cohort', 'institution', 'location', 'avatar', 'status', 'bio', 'skills', 'openToMentoring', 'openToWork'];
const editableData = (body) => Object.fromEntries(editableFields.filter((key) => key in body).map((key) => [key, body[key]]));

router.get('/', async (req, res, next) => {
  try {
    const { search = '', year, department, status } = req.query;
    if (Object.values(req.query).some(v=>typeof v!=='string')) return res.status(400).json({message:'Invalid directory filter.'});
    const filter = {};
    if(req.query.saved==='true')filter._id={$in:req.user.savedAlumni};
    if(req.query.location)filter.location=req.query.location;
    if(req.query.mentors==='true')filter.openToMentoring=true;
    const safeSearch = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100);
    if (safeSearch) filter.$or = [
      { name: { $regex: safeSearch, $options: 'i' } },
      { email: { $regex: safeSearch, $options: 'i' } },
      { company: { $regex: safeSearch, $options: 'i' } },
      { role: { $regex: safeSearch, $options: 'i' } },
      { institution: { $regex: safeSearch, $options: 'i' } },
      { skills: { $regex: safeSearch, $options:'i' } },
      { location: { $regex: safeSearch, $options:'i' } },
      { cohort: { $regex: safeSearch, $options: 'i' } },
    ];
    if (year) filter.graduationYear = Number(year);
    if (department) filter.department = department;
    if (status) filter.status = status;
    const paged = req.query.page !== undefined;
    const page=Number(req.query.page || 1),size=Number(req.query.size || 6);
    if(!Number.isSafeInteger(page)||page<1||page>1000000||!Number.isInteger(size)||size<1||size>100)return res.status(400).json({message:'Invalid page or page size.'});
    const sort=['name','graduationYear','company','department','location'].includes(req.query.sort)?req.query.sort:'name';
    const [people,total]=await Promise.all([Alumni.find(filter).sort({[sort]:req.query.direction==='desc'?-1:1,_id:1}).skip(paged?(page-1)*size:0).limit(paged?size:1000),paged?Alumni.countDocuments(filter):null]);
    const emails = people.map((person) => person.email).filter(Boolean);
    const accounts = emails.length ? await User.find({ role: 'alumni', email: { $in: emails } }).select('_id email lastSeen verificationStatus') : [];
    const accountsByEmail = new Map(accounts.filter((account) => !['pending', 'rejected'].includes(account.verificationStatus)).map((account) => [account.email, account]));
    const onlineCutoff = Date.now() - 2 * 60 * 1000;
    const rows=people.map((person) => {
      const account = accountsByEmail.get(person.email);
      return { ...person.toObject(), userId: account?.id || null, isOnline: Boolean(account?.lastSeen && account.lastSeen.getTime() >= onlineCutoff) };
    });
    res.json(paged?{rows,total,page,size}:rows);
  } catch (error) { next(error); }
});

router.get('/summary',async(_req,res,next)=>{
  try{
    const [groups,years,departments,samples]=await Promise.all([
      Alumni.aggregate([{$group:{_id:'$status',count:{$sum:1}}}]),Alumni.distinct('graduationYear'),Alumni.distinct('department'),Alumni.countDocuments({recordOrigin:'sample'})
    ]);
    res.json({total:groups.reduce((n,g)=>n+g.count,0),counts:Object.fromEntries(groups.map(g=>[g._id,g.count])),years:years.filter(Boolean).sort((a,b)=>b-a),departments:departments.filter(Boolean).sort(),samples});
  }catch(error){next(error);}
});

router.delete('/sample-data', requireAdmin, async (_req, res, next) => {
  try {
    const result = await Alumni.deleteMany({ recordOrigin: 'sample' });
    res.json({ deleted: result.deletedCount, message: 'Illustrative sample alumni records removed.' });
  } catch (error) { next(error); }
});

router.post(['/import','/import/preview'], requireAdmin, async (req, res, next) => {
  try {
    const records = req.body.records;
    if (!Array.isArray(records) || !records.length || records.length > 500) return res.status(400).json({message:'Provide between 1 and 500 rows.'});
    const normalized = value => String(value || '').trim().toLowerCase().replace(/\s+/g,' ');
    const identity = row => [normalized(row.name),row.graduationYear,normalized(row.department)].join('|');
    const emails = records.map(row=>normalized(row?.email));
    const years = records.map(row=>Number(row?.graduationYear)).filter(Number.isInteger);
    const enrollmentNumbers = records.map(row => normalized(row?.enrollmentNumber)).filter(Boolean);
    const existing = await Alumni.find({$or:[{email:{$in:emails}},{graduationYear:{$in:years}},{enrollmentNumber:{$in:enrollmentNumbers}}]}).select('email enrollmentNumber name department graduationYear').lean();
    const seenEmails = new Set(existing.map(row=>normalized(row.email)));
    const seenEnrollmentNumbers = new Set(existing.map(row => normalized(row.enrollmentNumber)).filter(Boolean));
    const seenPeople = new Set(existing.map(identity));
    const ready = [], errors = [];
    for (const [index,source] of records.entries()) {
      const row = index+2, record = editableData(source && typeof source==='object' ? source : {});
      record.email=normalized(record.email);
      record.graduationYear=Number(record.graduationYear);
      record.recordOrigin='import';
      let message;
      if(typeof record.name!=='string' || !record.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email) || !Number.isInteger(record.graduationYear) || record.graduationYear<1950 || record.graduationYear>2100) message='Invalid name, email, or graduation year.';
      else if(seenEmails.has(record.email)) message='Duplicate email.';
      else if(record.enrollmentNumber && seenEnrollmentNumbers.has(normalized(record.enrollmentNumber))) message='Duplicate enrollment number.';
      else if(seenPeople.has(identity(record))) message='Possible duplicate name, department and batch. Review manually.';
      else if(new Alumni(record).validateSync()) message='Invalid profile fields.';
      if(message) errors.push({row,message});
      else {seenEmails.add(record.email);if(record.enrollmentNumber)seenEnrollmentNumbers.add(normalized(record.enrollmentNumber));seenPeople.add(identity(record));ready.push({row,record});}
    }
    if(req.path.endsWith('/preview')) return res.json({ready:ready.map(({row,record})=>({row,name:record.name,email:record.email})),errors});
    let imported=0;
    for(const {row,record} of ready) {
      try {await Alumni.create(record);imported++;}
      catch(error){if(error.code!==11000)throw error;errors.push({row,message:'Duplicate email.'});}
    }
    res.status(201).json({imported,skipped:errors.length,errors});
  } catch(error){next(error);}
});

router.get('/saved', async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('savedAlumni').lean();
    const savedRows = await Alumni.find({ _id: { $in: user?.savedAlumni || [] } }).select('_id').lean();
    res.json(savedRows.map((person) => String(person._id)));
  } catch (error) { next(error); }
});

router.post('/:id/save', async (req, res, next) => {
  try {
    const person = await Alumni.findById(req.params.id).select('_id');
    if (!person) return res.status(404).json({ message: 'Alumni profile not found.' });
    const user = await User.findById(req.user.id).select('savedAlumni');
    if (!user) return res.status(404).json({ message: 'Member account not found.' });
    const alreadySaved = user.savedAlumni.some((id) => String(id) === String(person._id));
    if (alreadySaved) user.savedAlumni.pull(person._id);
    else user.savedAlumni.addToSet(person._id);
    await user.save();
    res.json({ saved: !alreadySaved });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const person = await Alumni.findById(req.params.id);
    if (!person) return res.status(404).json({ message: 'Alumni record not found' });
    res.json(person);
  } catch (error) { next(error); }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try { res.status(201).json(await Alumni.create(editableData(req.body))); }
  catch (error) { next(error); }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const person = await Alumni.findByIdAndUpdate(req.params.id, editableData(req.body), { new: true, runValidators: true });
    if (!person) return res.status(404).json({ message: 'Alumni record not found' });
    res.json(person);
  } catch (error) { next(error); }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const person = await Alumni.findByIdAndDelete(req.params.id);
    if (!person) return res.status(404).json({ message: 'Alumni record not found' });
    res.json({ message: 'Alumni record deleted' });
  } catch (error) { next(error); }
});

export default router;
