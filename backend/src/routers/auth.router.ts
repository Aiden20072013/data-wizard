import express from "express";
import { forgotPassword, login, logout, refresh, register, resetPassword, verifyRegisterCode } from "../controllers/auth.controller.js";

export const authRouter = express.Router();

authRouter.post("/register", register);

authRouter.post("/verify-code", verifyRegisterCode);

authRouter.post("/login", login);

authRouter.post("/refresh", refresh);

authRouter.post("/logout", logout);

authRouter.post("/forgot-password", forgotPassword);

authRouter.post("/reset-password", resetPassword);