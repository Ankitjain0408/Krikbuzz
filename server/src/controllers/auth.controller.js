import {
  loginUser,
  requestPasswordReset,
  resetPasswordWithToken,
  signupUser,
  updateUserProfile,
} from '../services/auth.service.js';

export const signup = async (req, res, next) => {
  try {
    const result = await signupUser({
      name: req.body.name,
      email: req.body.email,
      password: req.body.password,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const result = await loginUser({
      email: req.body.email,
      password: req.body.password,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res) => {
  res.status(200).json({ user: req.user.toSafeJSON() });
};

export const updateMe = async (req, res, next) => {
  try {
    const user = await updateUserProfile(req.user._id, {
      name: req.body.name,
      avatar: req.body.avatar,
    });
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const result = await requestPasswordReset(req.body.email);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const result = await resetPasswordWithToken({
      token: req.body.token,
      password: req.body.password,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};
