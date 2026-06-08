const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const { authenticate, optionalAuth } = require('../middleware/auth');

// Helper: generate slug from title
function generateSlug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-') + '-' + Date.now();
}

// ─── GET ALL POSTS ──────────────────────────────────────────
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { page = 1, limit = 10, tag, search, author } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT p.id, p.title, p.slug, p.excerpt, p.cover_image, p.tags, p.views, p.likes,
             p.status, p.created_at, p.updated_at,
             u.id as author_id, u.username, u.full_name, u.avatar_url,
             COUNT(DISTINCT c.id) as comment_count
      FROM posts p
      JOIN users u ON p.author_id = u.id
      LEFT JOIN comments c ON c.post_id = p.id AND c.is_approved = TRUE
      WHERE p.status = 'published'
    `;

    const params = [];
    let paramIdx = 1;

    if (tag) {
      query += ` AND $${paramIdx} = ANY(p.tags)`;
      params.push(tag);
      paramIdx++;
    }

    if (search) {
      query += ` AND (p.title ILIKE $${paramIdx} OR p.content ILIKE $${paramIdx})`;
      params.push(`%${search}%`);
      paramIdx++;
    }

    if (author) {
      query += ` AND u.username = $${paramIdx}`;
      params.push(author);
      paramIdx++;
    }

    query += ` GROUP BY p.id, u.id ORDER BY p.created_at DESC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
    params.push(Number(limit), Number(offset));

    const result = await pool.query(query, params);

    // Count total
    const countResult = await pool.query(
      `SELECT COUNT(*) FROM posts WHERE status = 'published'`
    );

    res.json({
      posts: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: Number(page),
      totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── GET SINGLE POST ────────────────────────────────────────
router.get('/:slug', optionalAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.*, u.id as author_id, u.username, u.full_name, u.bio as author_bio, u.avatar_url
       FROM posts p
       JOIN users u ON p.author_id = u.id
       WHERE p.slug = $1 AND p.status = 'published'`,
      [req.params.slug]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Increment views
    await pool.query('UPDATE posts SET views = views + 1 WHERE slug = $1', [req.params.slug]);

    // Get comments
    const comments = await pool.query(
      `SELECT c.id, c.content, c.parent_id, c.created_at,
              u.id as author_id, u.username, u.full_name, u.avatar_url
       FROM comments c
       JOIN users u ON c.author_id = u.id
       WHERE c.post_id = $1 AND c.is_approved = TRUE
       ORDER BY c.created_at ASC`,
      [result.rows[0].id]
    );

    res.json({ post: result.rows[0], comments: comments.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── CREATE POST ────────────────────────────────────────────
router.post('/', authenticate, [
  body('title').trim().isLength({ min: 3, max: 300 }),
  body('content').trim().isLength({ min: 10 }),
  body('status').optional().isIn(['draft', 'published']),
  body('tags').optional().isArray(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { title, content, excerpt, cover_image, tags = [], status = 'published' } = req.body;
  const slug = generateSlug(title);

  try {
    const result = await pool.query(
      `INSERT INTO posts (title, slug, content, excerpt, cover_image, author_id, tags, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [title, slug, content, excerpt || content.substring(0, 150) + '...', cover_image, req.user.id, tags, status]
    );

    res.status(201).json({ message: 'Post created', post: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── UPDATE POST ────────────────────────────────────────────
router.put('/:id', authenticate, [
  body('title').optional().trim().isLength({ min: 3, max: 300 }),
  body('content').optional().trim().isLength({ min: 10 }),
  body('status').optional().isIn(['draft', 'published', 'archived']),
], async (req, res) => {
  try {
    const post = await pool.query('SELECT * FROM posts WHERE id = $1', [req.params.id]);
    if (post.rows.length === 0) return res.status(404).json({ error: 'Post not found' });

    if (post.rows[0].author_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to edit this post' });
    }

    const { title, content, excerpt, cover_image, tags, status } = req.body;

    const result = await pool.query(
      `UPDATE posts SET
        title = COALESCE($1, title),
        content = COALESCE($2, content),
        excerpt = COALESCE($3, excerpt),
        cover_image = COALESCE($4, cover_image),
        tags = COALESCE($5, tags),
        status = COALESCE($6, status)
       WHERE id = $7 RETURNING *`,
      [title, content, excerpt, cover_image, tags, status, req.params.id]
    );

    res.json({ message: 'Post updated', post: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── DELETE POST ────────────────────────────────────────────
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const post = await pool.query('SELECT * FROM posts WHERE id = $1', [req.params.id]);
    if (post.rows.length === 0) return res.status(404).json({ error: 'Post not found' });

    if (post.rows[0].author_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this post' });
    }

    await pool.query('DELETE FROM posts WHERE id = $1', [req.params.id]);
    res.json({ message: 'Post deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── MY POSTS ───────────────────────────────────────────────
router.get('/user/my-posts', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.*, COUNT(c.id) as comment_count
       FROM posts p
       LEFT JOIN comments c ON c.post_id = p.id
       WHERE p.author_id = $1
       GROUP BY p.id
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ posts: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
