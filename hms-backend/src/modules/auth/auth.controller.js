const authService = require('./auth.service');

async function login(req, res) {
  const result = await authService.login(req.body);
  res.json(result);
}

async function me(req, res) {
  const user = await authService.getProfile(req.user.id);
  res.json(user);
}

async function register(req, res) {
  const created = await authService.registerStaff(req.body);
  res.status(201).json(created);
}

module.exports = {
  login,
  me,
  register,
};
