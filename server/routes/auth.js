import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { settings } from '../models/Institution.js';
import Alumni from '../models/Alumni.js';
import { databaseReady, requireAuth } from '../middleware/auth.js';
import { jwtSecret, secureCookies } from '../config/settings.js';
import { normalizeEmail, passwordHint, validEmail, validPassword } from '../validators/credentials.js';
import { digestToken, sendAccountLink, validToken } from '../services/accountTokens.js';

const router = Router();
const safeUser = (user) => ({
  id: user.id, name: user.name, email: user.email, role: user.role,
  program: user.program, graduationYear: user.graduationYear, department: user.department,
  institution: user.institution, verificationStatus: user.role === 'alumni' && ['not_required', undefined, null].includes(user.verificationStatus) ? 'verified' : (user.verificationStatus || 'not_required'), verificationNote: user.verificationNote,
  company: user.company, jobTitle: user.jobTitle, employmentSector: user.employmentSector, location: user.location,
  desiredSkills:user.desiredSkills, targetRole:user.targetRole, mentorshipTopics:user.mentorshipTopics,
  bio: user.bio, skills: user.skills, careerInterests: user.careerInterests, careerJourney: user.careerJourney, openToMentoring: user.openToMentoring,
  mentorSlots:user.mentorSlots,offerReferrals:user.offerReferrals,showDirectoryEmail:user.showDirectoryEmail,receiveNotifications:user.receiveNotifications,hasPhoto:user.hasPhoto,
  openToWork: user.openToWork,
  emailVerified: Boolean(user.emailVerifiedAt),
});
const cookieOptions = () => ({ httpOnly: true, secure: secureCookies, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
const signSession = (user) => jwt.sign({ sub: user.id, ver: user.sessionVersion || 0 }, jwtSecret, { algorithm: 'HS256', expiresIn: '7d' });

router.post('/register', databaseReady, async (req, res, next) => {
  try {
    const { name, email, password, graduationYear, department, role: requestedRole = 'student', company = '', jobTitle = '', location = '', institution = '', enrollmentNumber = '' } = req.body;
    if (requestedRole === 'admin') return res.status(403).json({ message: 'Administrators must be provisioned by an existing administrator or the server operator.' });
    if (!['student', 'alumni'].includes(requestedRole)) return res.status(400).json({ message: 'Choose a student or alumni account.' });
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) return res.status(400).json({ message: 'Enter a name between 2 and 80 characters.' });
    const normalizedEmail = normalizeEmail(email);
    if (!validEmail(normalizedEmail)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (!validPassword(password)) return res.status(400).json({ message: passwordHint });
    const config = await settings();
    const program = req.body.program || '';
    if (!config.departments.includes(department) || (config.programs.length && !config.programs.includes(program)) || typeof program !== 'string' || program.length > 80 || (config.batches.length && !config.batches.includes(Number(graduationYear)))) return res.status(400).json({ message: 'Choose an available department, program and graduation batch.' });
    const year = Number(graduationYear);
    const currentYear = new Date().getFullYear();
    if (typeof department !== 'string' || department.trim().length < 2) return res.status(400).json({ message: 'Choose your department.' });
    if (typeof enrollmentNumber !== 'string' || ((requestedRole === 'student' || config.alumniEnrollment || enrollmentNumber.trim()) && enrollmentNumber.trim().length < 2)) return res.status(400).json({ message: 'Enter your enrollment number.' });
    if (!Number.isInteger(year) || (requestedRole === 'student' ? year < currentYear || year > currentYear + 10 : year < 1950 || year > currentYear)) return res.status(400).json({ message: requestedRole === 'student' ? 'Enter a valid expected graduation year.' : 'Enter a valid graduation year.' });
    if (!config.name && requestedRole === 'alumni' && (typeof institution !== 'string' || institution.trim().length < 2)) return res.status(400).json({ message: 'Enter the institution where you graduated.' });
    if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({
      name: name.trim(), email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12),
      role: requestedRole, program,
      graduationYear: graduationYear ? Number(graduationYear) : undefined,
      institution: config.name || (typeof institution === 'string' ? institution.trim().slice(0, 160) : ''),
      enrollmentNumber: typeof enrollmentNumber === 'string' ? enrollmentNumber.trim().slice(0, 80) : '',
      verificationStatus: requestedRole === 'alumni' || config.studentReview ? 'pending' : 'not_required',
      department: typeof department === 'string' ? department.trim().slice(0, 80) : '',
      company: typeof company === 'string' ? company.trim().slice(0, 120) : '',
      jobTitle: typeof jobTitle === 'string' ? jobTitle.trim().slice(0, 120) : '',
      location: typeof location === 'string' ? location.trim().slice(0, 120) : '',
    });
    if (user.role === 'alumni') {
      try {
        await Alumni.updateOne({ email: user.email }, { $setOnInsert: {
          email: user.email, name: user.name, role: user.jobTitle || 'Alumni', company: user.company,
          graduationYear: user.graduationYear, institution: user.institution, department: user.department,
          enrollmentNumber: user.enrollmentNumber, location: user.location, status: 'Pending', recordOrigin: 'manual',
        } }, { upsert: true, runValidators: true });
      } catch {
        // Approval can synchronize the directory from the canonical account.
        console.error('Could not synchronize a new alumni directory record.');
      }
    }
    sendLink(req.app.locals.mail, user, 'verify');
    res.cookie('alumni_session', signSession(user), cookieOptions()).status(201).json({ user: safeUser(user), emailVerificationEnabled: Boolean(req.app.locals.mail) });
  } catch (error) { next(error); }
});

router.post('/login', databaseReady, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || Buffer.byteLength(password) > 512 || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: 'Email or password is incorrect.' });
    if (user.suspended) return res.status(403).json({message:'Your account is suspended. Contact your institution.'});
    if (req.body.role && user.role !== req.body.role) return res.status(403).json({ message: `This account is registered as ${user.role}. Choose that account type to sign in.` });
    res.cookie('alumni_session', signSession(user), cookieOptions()).json({ user: safeUser(user), emailVerificationEnabled: Boolean(req.app.locals.mail) });
  } catch (error) { next(error); }
});

router.post('/logout', (_req, res) => { res.clearCookie('alumni_session', { httpOnly: true, secure: secureCookies, sameSite: 'lax', path: '/' }); res.json({ message: 'Signed out.' }); });
const accountResponse = (req) => ({ user: safeUser(req.user), emailVerificationEnabled: Boolean(req.app.locals.mail) });
router.get('/me', databaseReady, requireAuth, (req, res) => res.json(accountResponse(req)));

router.post('/presence', databaseReady, requireAuth, async (req, res, next) => {
  try {
    await User.updateOne({ _id: req.user.id }, { $set: { lastSeen: new Date() } }, { timestamps: false });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

router.patch('/me', databaseReady, requireAuth, async (req, res, next) => {
  try {
    for (const key of ['offerReferrals','openToMentoring','openToWork','showDirectoryEmail','receiveNotifications']) {
      if(key in req.body && typeof req.body[key]!=='boolean')return res.status(400).json({message:'Invalid profile preference.'});
    }
    if(req.body.offerReferrals && (req.user.role!=='alumni'||['pending','rejected'].includes(req.user.verificationStatus)))return res.status(403).json({message:'Verification is required to offer referrals.'});
    if('mentorSlots' in req.body && (req.user.role!=='alumni'||!Array.isArray(req.body.mentorSlots)||req.body.mentorSlots.length>50||req.body.mentorSlots.some(v=>typeof v!=='string'||!Number.isFinite(Date.parse(v)))))return res.status(400).json({message:'Provide up to 50 appointment dates.'});
    const allowed = ['mentorSlots','offerReferrals','showDirectoryEmail','receiveNotifications','name', 'graduationYear', 'department', 'company', 'jobTitle', 'employmentSector', 'location', 'bio', 'targetRole','desiredSkills','mentorshipTopics','skills', 'careerInterests', 'careerJourney', 'openToMentoring', 'openToWork'];
    if (req.user.role === 'alumni' && ['pending', 'rejected'].includes(req.user.verificationStatus) && (req.body.openToMentoring === true || req.body.openToWork === true)) return res.status(403).json({ message: 'Your alumni profile must be verified before enabling these features.' });
    if ('careerJourney' in req.body && req.user.role !== 'alumni') return res.status(403).json({ message: 'Only alumni can publish a career journey.' });
    if ('careerJourney' in req.body && (!Array.isArray(req.body.careerJourney) || req.body.careerJourney.length > 12 || req.body.careerJourney.some((step) => !step || typeof step !== 'object' || !Number.isInteger(Number(step.year)) || Number(step.year) < 1950 || Number(step.year) > new Date().getFullYear() + 1 || typeof step.title !== 'string' || step.title.trim().length < 2))) return res.status(400).json({ message: 'Career journey steps need a valid year and role title (up to 12 steps).' });
    for (const key of allowed) if (key in req.body) {
      if (['skills','careerInterests','desiredSkills','mentorshipTopics'].includes(key)) req.user[key] = Array.isArray(req.body[key]) ? req.body[key].slice(0, 20).map((value) => typeof value === 'string' && value.trim().slice(0, key === 'skills' ? 40 : 60)).filter(Boolean) : [];
      else if (key === 'careerJourney') req.user[key] = req.body[key].slice(0, 12).map((step) => ({ year: Number(step.year), title: step.title.trim().slice(0, 120), company: String(step.company || '').trim().slice(0, 120), description: String(step.description || '').trim().slice(0, 300), skills: Array.isArray(step.skills) ? step.skills.slice(0, 12).map((value) => String(value).trim().slice(0, 40)).filter(Boolean) : [] }));
      else req.user[key] = req.body[key];
    }
    await req.user.save();
    if (req.user.role === 'alumni' && !['pending', 'rejected'].includes(req.user.verificationStatus)) await Alumni.findOneAndUpdate({ email: req.user.email }, {
      $set: { name: req.user.name, role: req.user.jobTitle || 'Alumni', company: req.user.company, graduationYear: req.user.graduationYear || new Date().getFullYear(), department: req.user.department || 'Other', location: req.user.location, bio: req.user.bio, skills: req.user.skills, openToMentoring: req.user.openToMentoring, openToWork: req.user.openToWork, status: 'Connected' },
      $setOnInsert: { email: req.user.email, recordOrigin: 'manual' },
    }, { upsert: true, new: true, runValidators: true });
    res.json(accountResponse(req));
  } catch (error) { next(error); }
});

router.patch('/password', databaseReady, requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (typeof currentPassword !== 'string' || !user || !(await bcrypt.compare(currentPassword, user.passwordHash))) return res.status(400).json({ message: 'Current password is incorrect.' });
    if (!validPassword(newPassword)) return res.status(400).json({ message: passwordHint });
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updated = await User.findOneAndUpdate(
      { _id: user.id, passwordHash: user.passwordHash },
      { $set: { passwordHash }, $inc: { sessionVersion: 1 }, $unset: { passwordReset: 1 } },
      { new: true },
    );
    if (!updated) return res.status(409).json({ message: 'Password changed in another request. Sign in again.' });
    res.cookie('alumni_session', signSession(updated), cookieOptions()).json({ message: 'Password updated.' });
  } catch (error) { next(error); }
});

router.post('/resubmit',databaseReady,requireAuth,async(req,res,next)=>{
  try{
    const {institution,enrollmentNumber}=req.body;
    const config=await settings();
    const name=config.name || institution;
    if(typeof name!=='string'||name.trim().length<2||name.length>160||typeof enrollmentNumber!=='string'||enrollmentNumber.length>80||((config.alumniEnrollment||req.user.role==='student')&&!enrollmentNumber.trim()))return res.status(400).json({message:'Check institution and enrollment details.'});
    const user=await User.findOneAndUpdate({_id:req.user.id,verificationStatus:'rejected'},{$set:{institution:name.trim(),enrollmentNumber:enrollmentNumber.trim(),verificationStatus:'pending',verificationNote:''},$push:{verificationHistory:{decision:'resubmitted'}}},{new:true});
    if(!user)return res.status(409).json({message:'Only rejected requests can be resubmitted.'});
    res.json({user:safeUser(user)});
  }catch(error){next(error);}
});

function sendLink(mail, user, purpose) {
  if (mail && user) {
    void sendAccountLink(mail, user, purpose).catch(() => console.error('Could not send account email:', purpose));
  }
}

router.post('/forgot-password', databaseReady, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!validEmail(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (!req.app.locals.mail) return res.status(503).json({ message: 'Email recovery is unavailable. Contact your portal administrator.' });
    sendLink(req.app.locals.mail, await User.findOne({ email }), 'reset');
    res.status(202).json({ message: 'If an account exists for that address, a reset link will be sent.' });
  } catch (error) { next(error); }
});

router.post('/reset-password', databaseReady, async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const invalidLink = 'This password reset link is invalid or has expired.';
    if (!validToken(token)) return res.status(400).json({ message: invalidLink });
    if (!validPassword(password)) return res.status(400).json({ message: passwordHint });
    const filter = { 'passwordReset.digest': digestToken(token), 'passwordReset.expiresAt': { $gt: new Date() } };
    if (!(await User.exists(filter))) return res.status(400).json({ message: invalidLink });
    const passwordHash = await bcrypt.hash(password, 12);
    filter['passwordReset.expiresAt'].$gt = new Date();
    const updated = await User.updateOne(filter, {
      $set: { passwordHash }, $inc: { sessionVersion: 1 }, $unset: { passwordReset: 1 },
    });
    if (!updated.modifiedCount) return res.status(400).json({ message: invalidLink });
    res.clearCookie('alumni_session', { httpOnly: true, secure: secureCookies, sameSite: 'lax', path: '/' });
    res.json({ message: 'Password reset. Sign in with your new password.' });
  } catch (error) { next(error); }
});

router.post('/email-verification/send', databaseReady, requireAuth, (req, res) => {
  if (!req.app.locals.mail) return res.status(503).json({ message: 'Email verification is unavailable.' });
  if (req.user.emailVerifiedAt) return res.json({ message: 'Your email is already verified.' });
  sendLink(req.app.locals.mail, req.user, 'verify');
  res.status(202).json({ message: 'A verification link will be sent to your email.' });
});

router.post('/email-verification/confirm', databaseReady, async (req, res, next) => {
  try {
    const { token } = req.body;
    const invalidLink = 'This email verification link is invalid or has expired.';
    if (!validToken(token)) return res.status(400).json({ message: invalidLink });
    const updated = await User.updateOne({
      'emailVerification.digest': digestToken(token), 'emailVerification.expiresAt': { $gt: new Date() },
    }, { $set: { emailVerifiedAt: new Date() }, $unset: { emailVerification: 1 } });
    if (!updated.modifiedCount) return res.status(400).json({ message: invalidLink });
    res.json({ message: 'Email verified.' });
  } catch (error) { next(error); }
});

export default router;
