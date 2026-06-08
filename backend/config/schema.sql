-- =============================================
-- Blog Platform Database Schema
-- PostgreSQL Setup Script
-- =============================================

-- Drop tables if they exist (for fresh setup)
DROP TABLE IF EXISTS comments CASCADE;
DROP TABLE IF EXISTS posts CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- =============================================
-- USERS TABLE
-- =============================================
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100),
  bio TEXT,
  avatar_url VARCHAR(500),
  role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- POSTS TABLE
-- =============================================
CREATE TABLE posts (
  id SERIAL PRIMARY KEY,
  title VARCHAR(300) NOT NULL,
  slug VARCHAR(350) UNIQUE NOT NULL,
  content TEXT NOT NULL,
  excerpt TEXT,
  cover_image VARCHAR(500),
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  tags TEXT[],
  views INTEGER DEFAULT 0,
  likes INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- COMMENTS TABLE
-- =============================================
CREATE TABLE comments (
  id SERIAL PRIMARY KEY,
  content TEXT NOT NULL,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
  is_approved BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- INDEXES
-- =============================================
CREATE INDEX idx_posts_author ON posts(author_id);
CREATE INDEX idx_posts_status ON posts(status);
CREATE INDEX idx_posts_slug ON posts(slug);
CREATE INDEX idx_comments_post ON comments(post_id);
CREATE INDEX idx_comments_author ON comments(author_id);

-- =============================================
-- AUTO-UPDATE TIMESTAMP FUNCTION
-- =============================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_posts_updated_at
  BEFORE UPDATE ON posts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_comments_updated_at
  BEFORE UPDATE ON comments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- =============================================
-- SAMPLE DATA
-- =============================================
INSERT INTO users (username, email, password_hash, full_name, bio, role) VALUES
('admin', 'admin@blog.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Admin User', 'Platform administrator', 'admin'),
('john_doe', 'john@example.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'John Doe', 'Full-stack developer and tech writer', 'user');

INSERT INTO posts (title, slug, content, excerpt, author_id, tags) VALUES
('Getting Started with Node.js', 'getting-started-with-nodejs', 
'Node.js is a powerful JavaScript runtime built on Chrome''s V8 engine. In this post, we''ll explore the basics of Node.js development and why it has become so popular among developers worldwide.

## Why Node.js?

Node.js uses an event-driven, non-blocking I/O model that makes it lightweight and efficient. It''s perfect for building data-intensive real-time applications.

## Key Features

- Asynchronous and Event-Driven
- Very Fast execution
- Single Threaded but Highly Scalable
- No Buffering

Start your Node.js journey today!',
'Learn the fundamentals of Node.js and why it is a great choice for backend development.',
1, ARRAY['nodejs', 'javascript', 'backend']),

('PostgreSQL Best Practices', 'postgresql-best-practices',
'PostgreSQL is one of the most advanced open-source relational databases available. Let''s dive into some best practices to help you get the most out of it.

## Indexing Strategy

Proper indexing is crucial for query performance. Always index columns used in WHERE clauses and JOIN conditions.

## Connection Pooling

Use connection pooling to manage database connections efficiently. Libraries like pg-pool make this straightforward in Node.js.

## Regular Maintenance

Run VACUUM and ANALYZE regularly to keep your database performing optimally.',
'Discover essential PostgreSQL best practices for performance and maintainability.',
2, ARRAY['postgresql', 'database', 'sql']);

INSERT INTO comments (content, post_id, author_id) VALUES
('Great introduction! This helped me get started quickly.', 1, 2),
('Really useful tips! I always forget about connection pooling.', 2, 1);

-- Verify setup
SELECT 'Setup complete!' AS message;
SELECT 'Users: ' || COUNT(*) FROM users;
SELECT 'Posts: ' || COUNT(*) FROM posts;
SELECT 'Comments: ' || COUNT(*) FROM comments;
