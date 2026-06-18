import { Router } from "express";

export const v1Router = Router();

v1Router.get("/", (_req, res) => {
    res.json({ success: true, data: { status: "Welcome to EdPlus CRM API", version: "v1" } });
});

export default v1Router;