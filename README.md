# Sandhya — Personalized Learning Roadmap & Skill Development Platform

A full-stack MERN-style web application built with **React**, **TypeScript**, **Tailwind CSS**, **Recharts**, **Node.js/Express**, **MongoDB/Mongoose**, **JWT + HttpOnly cookie authentication**, and **server-side Gemini AI integration** (with a clearly labeled rule-based fallback when AI credentials are unavailable).

## Key Features

- **Role-Based Authentication & Session Persistence**: Student registration, login/logout, forgot/reset password flow, protected routes, `HttpOnly; Secure; SameSite=None; Partitioned` session cookies with CSRF verification so logins survive page reloads, bcrypt password hashing, and first-run Administrator setup.
- **Resume Upload & AI Skill Extraction**: Upload a PDF/TXT/Markdown resume (up to 2 MB) or paste resume text to automatically extract technical skills, academic metadata, certifications, and projects into the student profile.
- **Student Profile, GitHub & Portfolio Links**: Track education details, college, graduation year, experience level, daily study hours, GitHub & portfolio links, certifications, project repo URLs, technical skill proficiencies, and email reminder preferences.
- **10 Industry Career Goals**: Predefined skill blueprints for Full Stack Developer, Frontend Developer, Backend Developer, Python Developer, Java Developer, Data Analyst, Software Tester, Cloud Engineer, DevOps Engineer, and AI/ML Engineer.
- **Standard, Adaptive & Practical Assessments**:
  - Timed MCQs across `Easy`, `Medium`, and `Hard` tiers with server-side grading and hidden answers before submission.
  - **Adaptive Mode** that dynamically steps question difficulty up or down after every answer.
  - **Practical Coding Challenges** for debugging and code-output reasoning with AI-assisted rubric evaluation.
- **Mock Interview Simulator**: Role-aligned 4-round mock interviews targeting the student's weakest skill gaps, scoring every response (0–100) with strengths, improvements, and strong-answer guides.
- **AI Skill Gap Analysis & Personalized Roadmaps**: Readiness %, radar/bar charts, plain-language AI explanations, prerequisite-ordered phases, assignments, mini projects, major capstone briefs, **PDF/Print export**, and **Markdown (`.md`) download**.
- **Progress Tracker & Email Digest Preview**: Daily activity logging, streaks, weekly/monthly charts, and optional Resend email delivery for password resets and weekly study digests (with built-in preview mode when `RESEND_API_KEY` is unset).
- **Verified Learning Resources & AI Assistant**: Curated official documentation/courses matched to skill gaps plus a context-aware mentoring chat.
- **Admin Dashboard**: Platform analytics, student account controls, and full CRUD management for Career Roles, Skills, Assessment Questions, and Learning Resources.

## Environment Variables

Copy `.env.example` to `.env` and configure values as needed:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
MONGODB_URI=
ADMIN_EMAIL=
ADMIN_PASSWORD=
RESEND_API_KEY=
EMAIL_FROM=
```

## Running Locally

```bash
npm install
npm run dev      # Starts unified Express API + Vite React frontend on port 3000
npm run lint     # TypeScript verification
npm run build    # Production bundle build
```
