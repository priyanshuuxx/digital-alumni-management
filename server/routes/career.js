import { Router } from 'express';
import User from '../models/User.js';

const router = Router();
const normalizedSkills = values => new Set((values || []).map(v => v.trim().toLowerCase().replace(/\.js$/, 'js')).filter(Boolean));
router.get('/compare/:id',async(req,res,next)=>{
  try{
    const mentor=await User.findOne({_id:req.params.id,role:'alumni',verificationStatus:{$nin:['pending','rejected']}}).select('skills');
    if(!mentor)return res.status(404).json({message:'Alumni profile unavailable.'});
    const mine=normalizedSkills(req.user.skills),theirs=normalizedSkills(mentor.skills);
    const matching=[...theirs].filter(s=>mine.has(s)),missing=[...theirs].filter(s=>!mine.has(s)),additional=[...mine].filter(s=>!theirs.has(s));
    return res.json({matching,missing,additional,percent:theirs.size?Math.round(100*matching.length/theirs.size):null});
  }catch(error){next(error);}
});
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get('/', async (req, res, next) => {
  try {
    const target = typeof req.query.target === 'string' ? req.query.target.trim().slice(0, 80) : '';
    const alumni = await User.find({ role: 'alumni', suspended:{$ne:true}, verificationStatus: { $nin: ['pending', 'rejected'] } })
      .select('name graduationYear department company jobTitle employmentSector skills careerJourney openToMentoring offerReferrals')
      .sort({ name: 1 }).limit(400).lean();
    const journeys = alumni.filter((person) => person.careerJourney?.length).map((person) => ({
      id: String(person._id), name: person.name, department: person.department,
      graduationYear: person.graduationYear, currentRole: person.jobTitle,
      currentCompany: person.company, steps: [...person.careerJourney].sort((a, b) => a.year - b.year),
    }));
    const matchingAlumni = target ? alumni.filter((person) => new RegExp(escapeRegex(target), 'i').test(person.jobTitle || '')) : alumni;
    const counts = new Map();
    for (const person of matchingAlumni) for (const skill of person.skills || []) {
      const label = String(skill).trim(); if (label) counts.set(label, (counts.get(label) || 0) + 1);
    }
    const studentSkills = req.user.role === 'student' ? new Set((req.user.skills || []).map((skill) => skill.toLowerCase().trim())) : new Set();
    const skills = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 16).map(([skill, count]) => ({ skill, alumniCount: count, matched: studentSkills.has(skill.toLowerCase()) }));
    const contacts = alumni.filter((person) => person.company && person.offerReferrals).map((person) => ({ id: String(person._id), name: person.name, company: person.company, jobTitle: person.jobTitle, department: person.department })).slice(0, 250);
    res.json({ profiles:matchingAlumni.map(p=>({id:p._id,name:p.name,jobTitle:p.jobTitle})), target, journeyCount: journeys.length, journeys, contacts, skillAlumniCount: matchingAlumni.length, skills });
  } catch (error) { next(error); }
});

export default router;
