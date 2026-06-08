# 📝 Blogify — Blog Platform with Comments

A full-stack blogging platform built with **Node.js**, **Express**, and **PostgreSQL**.

---

## 🚀 Quick Start

### Prerequisites
- Node.js v18+
- PostgreSQL 14+
- npm

---

## 📁 Project Structure

```
blog-platform/
├── backend/
│   ├── config/
│   │   ├── db.js          # PostgreSQL connection pool
│   │   └── schema.sql     # Database schema + sample data
│   ├── middleware/
│   │   └── auth.js        # JWT authentication middleware
│   ├── routes/
│   │   ├── auth.js        # Register, Login, Profile
│   │   ├── posts.js       # CRUD for blog posts
│   │   └── comments.js    # CRUD for comments
│   ├── server.js          # Express app entry point
│   ├── .env.example       # Environment variables template
│   └── package.json
└── frontend/
    └── public/
        ├── index.html     # Single-page app
        ├── css/style.css  # Stylesheet
        └── js/app.js      # Frontend logic
```

---

## ⚙️ Backend Setup

### 1. Setup PostgreSQL Database

```bash
# Login to PostgreSQL
psql -U postgres

# Create the database
CREATE DATABASE blogdb;
\q

# Run the schema
psql -U postgres -d blogdb -f backend/config/schema.sql
```

### 2. Configure Environment

```bash
cd backend
cp .env.example .env
```

Edit `.env` with your PostgreSQL credentials:
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=blogdb
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your_super_secret_key
PORT=5000
```

### 3. Install & Run Backend

```bash
cd backend
npm install
npm start
# or for development:
npm run dev
```

Backend runs at: **http://localhost:5000**

---

## 🎨 Frontend Setup

Open `frontend/public/index.html` directly in your browser, or serve it:

```bash
cd frontend
npx serve public -p 3000
```

Frontend runs at: **http://localhost:3000**

> Make sure the backend is running first!

---

## 🔌 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/profile` | Get current user profile (auth) |
| PUT | `/api/auth/profile` | Update profile (auth) |

### Posts
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/posts` | Get all published posts |
| GET | `/api/posts/:slug` | Get single post + comments |
| POST | `/api/posts` | Create post (auth) |
| PUT | `/api/posts/:id` | Update post (auth, owner) |
| DELETE | `/api/posts/:id` | Delete post (auth, owner) |
| GET | `/api/posts/user/my-posts` | Get user's own posts (auth) |

### Comments
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/posts/:postId/comments` | Add comment (auth) |
| PUT | `/api/posts/comments/:id` | Update comment (auth, owner) |
| DELETE | `/api/posts/comments/:id` | Delete comment (auth, owner) |

---

## ✨ Features

- ✅ User Registration & Login (JWT Auth)
- ✅ Create, Edit, Delete Blog Posts
- ✅ Comment section with Replies
- ✅ Search & Pagination
- ✅ Post status (Published / Draft)
- ✅ Tags on posts
- ✅ View count tracking
- ✅ Admin role support
- ✅ Responsive design
- ✅ RESTful API with PostgreSQL

---

## 🛡️ Security Features

- Passwords hashed with **bcryptjs**
- JWT tokens (7-day expiry)
- Input validation with **express-validator**
- SQL injection protection via parameterized queries
- CORS configured

---

## 📦 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js, Express.js |
| Database | PostgreSQL (pg driver) |
| Auth | JWT + bcryptjs |
| Validation | express-validator |
| Frontend | Vanilla HTML/CSS/JS |
| Fonts | Playfair Display + DM Sans |

---

## 🔑 Sample Login (from seed data)

After running `schema.sql`, you can login with:
- **Email:** `admin@blog.com` | **Password:** `password`
- **Email:** `john@example.com` | **Password:** `password`
