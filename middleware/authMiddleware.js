const jwt = require('jsonwebtoken');
const prisma = require('../config/db');

/*module.exports = (req, res, next) => {
  const token = req.header('Authorization');
  if (!token) return res.status(401).json({ error: 'Access denied' });

  try {
    const verified = jwt.verify(token, 'your_jwt_secret');
    req.user = verified;
    next();
  } catch (err) {
    res.status(400).json({ error: 'Invalid token' });
  }
};*/

const authMiddleware = async (req, res, next) => {
  const token = req.header('Authorization');
  if (!token) return res.status(401).json({ error: 'Access denied' });

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET);
    
    const consultant = await prisma.consultant.findUnique({
      where: { id: verified.id },
      select: { id: true, name: true, email: true },
    })
    
    if (!consultant)
      { 
        return res.status(400).json({ error: 'Consultant not found' });
      }

    req.consultant = consultant;
    next();
  } catch (err) {
    res.status(400).json({ error: 'Invalid token' });
  }
}

module.exports = authMiddleware;