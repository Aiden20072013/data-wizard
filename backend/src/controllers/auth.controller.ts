import type { Request, Response } from "express";
import { forgotPasswordBody, loginBody, logoutCookies, refreshCookies, registerBody, resetPasswordBody, verifyRegisterCodeBody } from "../lib/validators.js";
import * as authService from "../services/auth.service.js";
import { env } from "node:process";
import { pool } from "../lib/db.js";


export async function register(req: Request, res: Response) {
    const { email, password } = registerBody.parse(req.body);

    const { challengeId } = await authService.register(email, password);

    return res.status(200).json({ challengeId });
}

export async function verifyRegisterCode(req: Request, res: Response) {
    const { challengeId, code } = verifyRegisterCodeBody.parse(req.body);

    const { accessToken, refreshToken } = await authService.verifyRegisterCode(challengeId, code);

    res.cookie("refreshToken", refreshToken, { httpOnly: true, sameSite: "strict", secure: env.NODE_ENV === "development" ? false : true, path: "/auth" });
    return res.status(201).json({ accessToken });
}

export async function login(req: Request, res: Response) {
    const { email, password } = loginBody.parse(req.body);

    const { accessToken, refreshToken } = await authService.login(email, password);

    res.cookie("refreshToken", refreshToken, { httpOnly: true, sameSite: "strict", secure: env.NODE_ENV === "development" ? false : true, path: "/auth" });
    return res.status(200).json({ accessToken });
}

export async function refresh(req: Request, res: Response) {
    const { refreshToken } = refreshCookies.parse(req.cookies);

    const { accessToken, newRefreshToken } = await authService.refresh(refreshToken);

    res.cookie("refreshToken", newRefreshToken, { httpOnly: true, sameSite: "strict", secure: env.NODE_ENV === "development" ? false : true, path: "/auth" });
    return res.status(200).json({ accessToken });
}

export async function logout(req: Request, res: Response) {
    const { refreshToken } = logoutCookies.parse(req.cookies);

    await authService.logout(refreshToken);

    res.clearCookie("refreshToken", { httpOnly: true, sameSite: "strict", secure: env.NODE_ENV === "development" ? false : true, path: "/auth"});
    return res.sendStatus(204);
}

export async function forgotPassword(req: Request, res: Response) {
    const { email } = forgotPasswordBody.parse(req.body);

    await authService.forgotPassword(email);

    return res.json({ message: "If that email is registered, a link to reset your password has been sent" });
}

export async function resetPassword(req: Request, res: Response) {
    const { password, token } = resetPasswordBody.parse(req.body);

    await authService.resetPassword(password, token);
    return res.sendStatus(204);
}