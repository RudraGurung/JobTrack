JobTrack
JobTrack is a full-stack job application tracking web application. It helps job seekers organize applications, monitor recruitment progress, and manage interviews, assessments, and follow-up dates from one dashboard.

Features
- Authentication: User registration and login with hashed passwords and JWT-based authentication.
- Job application management: Create, view, update, and delete job application records.
- Application pipeline: Track application status, including saved, applied, assessment, interview, offer, rejected, and withdrawn stages.
- Application details: Maintain company, position, location, job type, source, applied date, follow-up date, and notes.
- Interview management: Record interview schedule, type, status, meeting link, and notes.
- Assessment management: Track assessment title, due date, platform, status, link, and notes.
- Dashboard: View application statistics, recent applications, and upcoming recruitment activities.
- Search and filtering: Search applications and filter/sort results, with pagination.
- Upcoming activities: Review interviews, assessments, and follow-ups due within the next 14 days.
- Validation and security: Server-side validation, user-level data ownership, rate limiting, security headers, CORS configuration, and centralized error handling.
- Status page: Check application/API health from the frontend status page.


Technologies Used
Frontend:- React 19, Vite 6, Tailwind CSS 4
Routing:- React Router 7
Server state:- TanStack Query 5
Backend:- Node.js, Express 4
Database:- MongoDB, Mongoose 9
Authentication:- JSON Web Token (JWT), bcryptjs
Security:- Helmet, CORS, express-rate-limit
Testing:- Vitest, Supertest, React Testing Library, jsdom, mongodb-memory-server
Code quality:- ESLint, Prettier


Application Architecture
JobTrack follows a client-server architecture. The React frontend communicates with the Express REST API over HTTP using JSON. Protected requests include a JWT. The backend validates requests, checks authentication and record ownership, and uses Mongoose to read and write MongoDB documents.

┌───────────────────────────────────────────┐
│               React Frontend              │
│                                           │
│ Pages · Components · React Router         │
│ Auth Context · TanStack Query             │
└─────────────────────┬─────────────────────┘
                      │ HTTP / JSON
                      │ JWT for protected routes
┌─────────────────────▼─────────────────────┐
│                Express API                │
│                                           │
│ Routes → Middleware → Controllers         │
│ Authentication · Validation · Error       │
│ handling                                  │
└─────────────────────┬─────────────────────┘
                      │ Mongoose
┌─────────────────────▼─────────────────────┐
│                  MongoDB                  │
│                                           │
│ Users · Job Applications                  │
│ Interviews · Assessments                  │
└───────────────────────────────────────────┘

Each job application belongs to an authenticated user. API queries enforce ownership so users can access only their own application data.
Prerequisites
- Node.js (20 or later recommended)
- npm
- MongoDB database (MongoDB Atlas or a local MongoDB server)


Setup and Installation
1. Clone the repository:
   git clone https://github.com/RudraGurung/JobTrack.git
   cd JobTrack

2. Install root, backend, and frontend dependencies:
   npm install
   npm --prefix backend install
   npm --prefix frontend install

3. Create the backend environment file by copying the example:
   Windows PowerShell:
   Copy-Item backend/.env.example backend/.env
   macOS / Linux:
   cp backend/.env.example backend/.env

4. Edit backend/.env and configure the following variables:
   Variable	Purpose
   NODE_ENV	Set to development for local development.
   PORT	Backend port; the default is 5000.
   CLIENT_URL	Frontend origin; the default is http://localhost:5173.
   MONGODB_URI	MongoDB connection string.
   JWT_SECRET	Private random secret (at least 32 characters).
   JWT_EXPIRES_IN	Token lifetime, for example 7d.

5. The frontend uses http://localhost:5000/api by default. If you need to change it, copy frontend/.env.example to frontend/.env and set:
   VITE_API_BASE_URL=http://localhost:5000/api
   Do not put private keys or secrets in frontend environment variables. Never commit real .env files or credentials.


Running the Application

From the project root, run both development servers:
npm run dev
The application is available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000
- API health endpoint: http://localhost:5000/api/health
- Frontend status page: http://localhost:5173/status

You can also run each service in a separate terminal:
npm run dev:backend
npm run dev:frontend

Make sure MongoDB is running and the MONGODB_URI value is correct. Open the frontend URL, register an account, and log in to start managing job applications.

Optional development seed data
The project includes a development-only seed utility. Configure SEED_EMAIL with an address ending in example.com and SEED_PASSWORD (at least 8 characters) in the backend environment, then run:
npm run seed:dev
To remove only the records created by the seed utility:
npm run seed:clean
Do not use the seed utility in production.


Tests and Quality Checks
Run backend and frontend test suites:
npm test
Run them separately:
npm run test:backend
npm run test:frontend
Run linting, formatting checks, and the frontend production build:
npm run lint
npm run format:check
npm run build


Screenshots and Demonstration

### Dashboard
![Dashboard](screenshots/dashboard.png)

### Login Page
![Login](screenshots/login.png)

### Applications
![Applications](screenshots/applications.png)

### Analytics
![Analytics](screenshots/analytics.png)


Code0 was used as an AI coding assistant in JobTrack development process from planning the implementation till generating the code, debugging, analyzing errors, and testing.

1. Decomposition of the project: I decomposed the project into frontend, backend, database, authentication, and application management.
2. Backend APIs and validations: Code0 helped me implement the necessary APIs with Express routers, controllers, Mongoose schemas, JWT authentication, validation, and ownership check.
3. Frontend pages and forms: I utilized Code0 to implement the frontend pages and forms with React.
4. Interview and assessment workflows: The nested interview and assessment form logic, dates processing and validation of user input were implemented with help of Code0.
5. Testing and debugging: I used Code0 to investigate the failed tests, edge cases and issues with frontend-backend communication, and validated my changes using the test and quality checks of the project.
