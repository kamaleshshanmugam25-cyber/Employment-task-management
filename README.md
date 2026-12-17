# Employee Task & Project Management System (ETMS)

An enterprise-grade, full-stack Web Application built according to the complete PRD specifications for managing company projects, allocating tasks, monitoring employee in/out attendance, updating 0–100% progress metrics, and performing advanced AI analytics.

---

## 🌟 Key Features

### 1. Animated & Modern UI
- **Animated Sidebar & Sticky Navbar**: Built with CSS3 transitions and 3D transforms (`scale`, `translate`, `rotate`, cubic-bezier easing).
- **Glassmorphic Cards**: Sleek translucent cards with backdrop blur, hover elevation, and glowing active pills.
- **Quick Role Switcher**: Instant 1-click preview switching between **Admin**, **Manager**, and **Employee** perspectives.

### 2. Multi-Role Workflows
- **Admin**:
  - Full system oversight, department and user creation, enterprise project allocation, organization-wide reports, and user profile management.
- **Manager**:
  - Create and assign projects/tasks with priorities (`Low`, `Medium`, `High`, `Critical`), deadlines, categories, and member rosters.
  - Review live employee workloads, track overdue items, and communicate through comment streams.
- **Employee**:
  - Personal workbench showing assigned tasks and project goals.
  - Interactive **0% to 100% dynamic completion slider** with instant status transition (`Pending` -> `In Progress` -> `Completed`).
  - Daily **In & Out Attendance clock** with automated working hours calculation.
  - File attachments (PDF, DOCX, XLSX, JPG, ZIP) and discussion comments.

### 3. Analytics & Python FastAPI Microservice
- **Node.js REST Backend**: Fast, lightweight API with SQLite auto-migrations, JWT authentication, and pre-seeded enterprise dataset.
- **Python FastAPI Analytics Engine**: Microservice computing sprint velocity, burnout index scores, workload balance recommendations, and project completion forecasts.
- **Sprint Calendar**: Visual monthly deadline calendar with color-coded priority markers.

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js** (v18+ or v24+)
- **Python** (3.10+) with `py` launcher

### One-Click Launch
Double-click `start.bat` (or run `./start.ps1` in PowerShell).
The script will start both backend services and launch your browser at:
👉 **`http://localhost:5000`**

### Manual Launch

#### 1. Start Python FastAPI Microservice (Port 8000)
```bash
cd python-backend
py -m uvicorn main:app --port 8000
```

#### 2. Start Node.js Express Backend (Port 5000)
```bash
cd node-backend
npm install
node server.js
```

---

## 🔑 Demo Credentials (Or Use 1-Click Role Switcher)

| Role | Email | Password | Permissions |
|---|---|---|---|
| **Admin** | `admin@company.com` | `admin123` | Full system access, all departments, projects, and users |
| **Manager** | `manager@company.com` | `manager123` | Assign tasks & projects, team workload, performance reviews |
| **Employee** | `employee@company.com` | `employee123` | Personal task board, 0-100% progress slider, clock in/out |

---

## 📁 Project Architecture

```
employee-task-management/
├── database/
│   ├── schema.sql           # Complete relational SQL DDL
│   └── seed.sql             # Enterprise dataset seed
├── frontend/
│   ├── index.html           # Unified responsive SPA interface
│   ├── css/
│   │   ├── style.css        # Design tokens & glassmorphism
│   │   ├── sidebar-navbar.css # Animated CSS transforms & transitions
│   │   ├── dashboard.css    # KPI widgets & Chart.js layouts
│   │   ├── tasks.css        # Kanban columns, task cards & progress slider
│   │   └── responsive.css   # Mobile drawer & adaptive breakpoints
│   └── js/
│       ├── api.js           # Centralized REST client with JWT headers
│       ├── auth.js          # Authentication & 1-click role switcher
│       ├── app.js           # Single Page App router & attendance clock
│       ├── dashboard.js     # Role dashboards & interactive charts
│       ├── tasks.js         # Task CRUD, 0-100% slider, comments & files
│       ├── projects.js      # Project explainer board & team delegation
│       ├── employees.js     # Employee directory & performance ratings
│       ├── calendar.js      # Sprint deadline calendar
│       └── reports.js       # Reports & FastAPI analytics integration
├── node-backend/
│   ├── server.js            # Express API & static web server
│   ├── config/db.js         # SQLite database auto-migrator & seeder
│   ├── middleware/          # JWT auth & Multer file uploads
│   └── routes/              # Modular Express API endpoints
├── python-backend/
│   ├── main.py              # FastAPI predictive analytics engine
│   └── requirements.txt
├── start.bat                # Windows 1-click launcher
├── start.ps1                # PowerShell launcher
└── README.md
```
