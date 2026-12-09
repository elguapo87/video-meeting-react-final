import { verifyWebhook } from "@clerk/express/webhooks";
import type { Request, Response } from "express";
import { sql } from "../config/db";

export const handleClerkWebhook = async (req: Request, res: Response) => {
    try {
        const evt = await verifyWebhook(req);

        switch (evt.type) {
            case "user.created":
            case "user.updated": {
                const data = evt.data;

                const userId = data.id;

                const primaryEmail =
                    data.email_addresses.find(
                        (email) => email.id === data.primary_email_address_id
                    )?.email_address ??
                    data.email_addresses[0]?.email_address ??
                    "";

                const name =
                    `${data.first_name ?? ""} ${data.last_name ?? ""}`.trim() ||
                    "User";

                const image = data.image_url || "";

                await sql`
                    INSERT INTO users (id, name, email, image)
                    VALUES (${userId}, ${name}, ${primaryEmail}, ${image})
                    ON CONFLICT (id) DO UPDATE SET
                        name = EXCLUDED.name,
                        email = EXCLUDED.email,
                        image = EXCLUDED.image,
                        updated_at = NOW()
                `;

                console.log(`Clerk user ${evt.type}: ${userId}`);

                break;
            }

            case "user.deleted": {
                const userId = evt.data.id;

                if (userId) {
                    await sql`
                        DELETE FROM users
                        WHERE id = ${userId}
                    `;
                }

                console.log(`Clerk user deleted: ${userId}`);

                break;
            }

            default: {
                console.log(`Unhandled Clerk webhook event: ${evt.type}`);
            }
        }

        return res.status(200).json({
            success: true,
            eventType: evt.type,
        });

    } catch (error) {
        console.error("Clerk webhook error:", error);

        return res.status(400).json({
            success: false,
            error: "Webhook verification or processing failed",
        });
    }
};