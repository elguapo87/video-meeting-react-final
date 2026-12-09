import { getAuth } from "@clerk/express";
import { NextFunction, Request, Response } from "express";

export const protect = (req: Request, res: Response, next: NextFunction): void => {
    const { userId } = getAuth(req);

    if (!userId) {
        res.status(401).json({ error: "Not authorized, authentication required" });
        return;
    }

    req.user = { id: userId };

    next();
};