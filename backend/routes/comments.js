const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');

// ─── ADD COMMENT ────────────────────────────────────────────
router.post('/:postId/comments', authenticate, [
  body('content').trim().isLength({ min: 1, max: 2000 }),
  body('parent_id').optional().isInt(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { content, parent_id } = req.body;
  const { postId } = req.params;

  try {
    // Verify post exists
    const post = await pool.query('SELECT id FROM posts WHERE id = $1 AND status = $2', [postId, 'published']);
    if (post.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Verify parent comment exists if provided
    if (parent_id) {
      const parent = await pool.query('SELECT id FROM comments WHERE id = $1 AND post_id = $2', [parent_id, postId]);
      if (parent.rows.length === 0) {
        return res.status(400).json({ error: 'Parent comment not found' });
      }
    }

    const result = await pool.query(
      `INSERT INTO comments (content, post_id, author_id, parent_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, content, post_id, parent_id, created_at`,
      [content, postId, req.user.id, parent_id || null]
    );

    // Get full comment with user info
    const comment = await pool.query(
      `SELECT c.id, c.content, c.parent_id, c.created_at,
              u.id as author_id, u.username, u.full_name, u.avatar_url
       FROM comments c
       JOIN users u ON c.author_id = u.id
       WHERE c.id = $1`,
      [result.rows[0].id]
    );

    res.status(201).json({ message: 'Comment added', comment: comment.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── UPDATE COMMENT ─────────────────────────────────────────
router.put('/comments/:commentId', authenticate, [
  body('content').trim().isLength({ min: 1, max: 2000 }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const comment = await pool.query('SELECT * FROM comments WHERE id = $1', [req.params.commentId]);
    if (comment.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.rows[0].author_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const result = await pool.query(
      'UPDATE comments SET content = $1 WHERE id = $2 RETURNING *',
      [req.body.content, req.params.commentId]
    );

    res.json({ message: 'Comment updated', comment: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── DELETE COMMENT ─────────────────────────────────────────
router.delete('/comments/:commentId', authenticate, async (req, res) => {
  try {
    const comment = await pool.query('SELECT * FROM comments WHERE id = $1', [req.params.commentId]);
    if (comment.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.rows[0].author_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await pool.query('DELETE FROM comments WHERE id = $1', [req.params.commentId]);
    res.json({ message: 'Comment deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
