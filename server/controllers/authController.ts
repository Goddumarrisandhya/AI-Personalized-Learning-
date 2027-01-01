import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { env } from '../config/env.ts';
import { isMongoConnected } from '../config/database.ts';
import {
  clearSessionCookie,
  hashResetToken,
  setSessionCookie,
  signToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { getEmailLogForAddress, sendEmailNotification } from '../services/emailService.ts';
import { db } from '../utils/store.ts';

function sanitizeUser(u: (typeof db.users)[number]) {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    avatarUrl:
      u.avatarUrl ||
      (u.role === 'admin'
        ? '/src/assets/images/avatar_admin_director_1798650726532.jpg'
        : undefined),
    createdAt: u.createdAt,
  };
}

export async function getSystemStatus(_req: Request, res: Response) {
  return res.json({
    adminSetupRequired: !db.hasAdminAccount(),
    databaseMode: isMongoConnected() ? 'mongodb' : 'demo',
    aiConfigured: Boolean(env.GEMINI_API_KEY),
    emailConfigured: Boolean(env.RESEND_API_KEY),
  });
}

export async function registerStudent(req: Request, res: Response) {
  const { fullName, email, password, collegeName, graduationYear, starterPreset } = req.body as {
    fullName: string;
    email: string;
    password: string;
    collegeName?: string;
    graduationYear?: string;
    starterPreset?: boolean;
  };

  const normalizedEmail = email.trim().toLowerCase();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();
  const user = {
    id: db.newId('usr'),
    fullName: fullName.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'student' as const,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(user);

  const profile = db.createDefaultStudentProfile(user.id, user.fullName, user.email, Boolean(starterPreset));
  if (collegeName) profile.collegeName = collegeName.trim();
  if (graduationYear) profile.graduationYear = graduationYear.trim();
  profile.weeklyDigestEnabled = true;
  profile.streakRemindersEnabled = true;
  if (starterPreset) {
    db.seedDemoActivityForGuest(user.id);
  } else {
    db.ensureProgress(user.id);
  }
  db.ensureChatHistory(user.id);

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  setSessionCookie(res, token);
  return res.status(201).json({
    token,
    user: sanitizeUser(user),
    profile,
  });
}

export async function startDemoStudentSession(_req: Request, res: Response) {
  const suffix = crypto.randomBytes(3).toString('hex');
  const email = `sandhya.demo.${suffix}@sandhya.edu`;
  const passwordHash = await bcrypt.hash(crypto.randomBytes(18).toString('hex'), 10);
  const now = new Date().toISOString();

  const user = {
    id: db.newId('usr'),
    fullName: 'Sandhya',
    email,
    passwordHash,
    role: 'student' as const,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(user);

  const profile = db.createDefaultStudentProfile(user.id, user.fullName, user.email, true);
  profile.weeklyDigestEnabled = true;
  profile.streakRemindersEnabled = true;
  db.seedDemoActivityForGuest(user.id);

  const starterResult = {
    id: db.newId('res'),
    userId: user.id,
    assessmentId: 'asm-frontend-track',
    assessmentTitle: 'Frontend & React Readiness',
    score: 50,
    totalQuestions: 4,
    correctAnswers: 2,
    percentage: 50,
    timeTakenSeconds: 412,
    difficulty: 'Medium' as const,
    skillBreakdown: [
      { skillId: 'sk-html', skillName: 'HTML5', correct: 1, total: 1, percentage: 100 },
      { skillId: 'sk-css', skillName: 'CSS3', correct: 1, total: 1, percentage: 100 },
      { skillId: 'sk-js', skillName: 'JavaScript', correct: 0, total: 1, percentage: 0 },
      { skillId: 'sk-react', skillName: 'React.js', correct: 0, total: 1, percentage: 0 },
    ],
    questionReviews: [],
    completedAt: new Date(Date.now() - 86400000).toISOString(),
  };
  db.assessmentResults.push(starterResult);
  db.ensureChatHistory(user.id);

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  setSessionCookie(res, token);
  return res.status(201).json({
    token,
    user: sanitizeUser(user),
    profile,
  });
}

export async function claimFirstAdmin(req: Request, res: Response) {
  if (db.hasAdminAccount()) {
    return res.status(403).json({ error: 'An administrator account has already been claimed. Please sign in.' });
  }

  const { fullName, email, password } = req.body as {
    fullName: string;
    email: string;
    password: string;
  };
  const normalizedEmail = email.trim().toLowerCase();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'Email is already registered.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();
  const user = {
    id: db.newId('usr'),
    fullName: fullName.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'admin' as const,
    isActive: true,
    avatarUrl: '/src/assets/images/avatar_admin_director_1798650726532.jpg',
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(user);

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  setSessionCookie(res, token);
  return res.status(201).json({ token, user: sanitizeUser(user) });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as { email: string; password: string };
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (!user.isActive) {
    return res.status(403).json({ error: 'Your account has been deactivated. Contact an administrator.' });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  setSessionCookie(res, token);
  const profile = user.role === 'student' ? db.studentProfiles.find((p) => p.userId === user.id) : null;
  return res.json({
    token,
    user: sanitizeUser(user),
    profile,
  });
}

export async function logout(_req: Request, res: Response) {
  clearSessionCookie(res);
  return res.json({ message: 'Signed out successfully.' });
}

export async function getMe(req: AuthenticatedRequest, res: Response) {
  const user = db.users.find((u) => u.id === req.auth!.userId);
  if (!user) {
    return res.status(404).json({ error: 'Account not found.' });
  }
  const profile =
    user.role === 'student'
      ? db.studentProfiles.find((p) => p.userId === user.id) ||
        db.createDefaultStudentProfile(user.id, user.fullName, user.email, false)
      : null;
  return res.json({ user: sanitizeUser(user), profile });
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body as { email: string };
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email === normalizedEmail);

  if (!user) {
    return res.json({
      message: 'If an account matches that email, a password reset code has been issued.',
    });
  }

  const rawToken = crypto.randomBytes(20).toString('hex');
  user.resetTokenHash = hashResetToken(rawToken);
  user.resetTokenExpires = Date.now() + 15 * 60 * 1000;
  user.updatedAt = new Date().toISOString();

  const mail = await sendEmailNotification({
    to: user.email,
    subject: 'Sandhya — Password Reset Code',
    text: `Hello ${user.fullName}, use this one-time code to reset your password (expires in 15 minutes): ${rawToken}`,
    kind: 'password-reset',
  });

  return res.json({
    message:
      mail.sentVia === 'resend'
        ? 'Password reset code sent to your email address.'
        : 'Password reset token generated in preview mode (valid for 15 minutes).',
    demoResetToken: mail.sentVia === 'preview' ? rawToken : undefined,
  });
}

export async function resetPassword(req: Request, res: Response) {
  const { email, token, newPassword } = req.body as {
    email: string;
    token: string;
    newPassword: string;
  };
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user || !user.resetTokenHash || !user.resetTokenExpires) {
    return res.status(400).json({ error: 'Invalid or expired reset token.' });
  }
  if (Date.now() > user.resetTokenExpires) {
    return res.status(400).json({ error: 'Reset token has expired. Please request a new one.' });
  }
  const incomingHash = hashResetToken(token.trim());
  const match =
    incomingHash.length === user.resetTokenHash.length &&
    crypto.timingSafeEqual(Buffer.from(incomingHash), Buffer.from(user.resetTokenHash));
  if (!match) {
    return res.status(400).json({ error: 'Invalid or expired reset token.' });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  user.updatedAt = new Date().toISOString();

  return res.json({ message: 'Password updated successfully. You can now sign in.' });
}

export async function sendDigestReminderPreview(req: AuthenticatedRequest, res: Response) {
  const user = db.users.find((u) => u.id === req.auth!.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const profile = db.studentProfiles.find((p) => p.userId === user.id);
  const progress = db.ensureProgress(user.id);
  const role = db.careerRoles.find((r) => r.id === profile?.selectedCareerRoleId)?.title || 'your target role';

  const result = await sendEmailNotification({
    to: user.email,
    subject: `Sandhya Weekly Digest — ${progress.currentStreakDays}-day streak`,
    text: `Hi ${user.fullName}! You have logged ${Math.round(progress.totalMinutesLearned / 60 * 10) / 10} hours toward ${role} with a ${progress.currentStreakDays}-day active streak. Keep up the momentum!`,
    kind: 'weekly-digest',
  });

  return res.json({
    sentVia: result.sentVia,
    message:
      result.sentVia === 'resend'
        ? `Weekly digest email sent to ${user.email}.`
        : 'Preview digest recorded below (configure RESEND_API_KEY in Settings → Secrets for live email delivery).',
    logs: getEmailLogForAddress(user.email),
  });
}

export async function getMyEmailLogs(req: AuthenticatedRequest, res: Response) {
  const user = db.users.find((u) => u.id === req.auth!.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  return res.json({ logs: getEmailLogForAddress(user.email) });
}
