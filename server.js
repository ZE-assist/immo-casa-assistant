require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const nodemailer = require("nodemailer");

const app = express();

app.use(cors());
app.use(express.json());

let conversations = {};

const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    secure: false,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "home.html"));
});

app.get("/chat", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/admin", (req, res) => {
    res.sendFile(path.join(__dirname, "admin.html"));
});

app.get("/prospects", (req, res) => {
    const prospectsPath = path.join(__dirname, "prospects.json");

    if (!fs.existsSync(prospectsPath)) {
        fs.writeFileSync(prospectsPath, "[]");
    }

    const prospects = JSON.parse(
        fs.readFileSync(prospectsPath, "utf8")
    );

    res.json(prospects);
});

app.post("/message", async (req, res) => {
    const userId = "visiteur1";
    const message = req.body.message;

    if (!conversations[userId]) {
        conversations[userId] = {
            step: 1,
            prospect: {}
        };

        return res.json({
            reply: "Bonjour 👋 Quel est votre prénom ?"
        });
    }

    const conversation = conversations[userId];
    let reply = "";

    if (conversation.step === 1) {
        conversation.prospect.prenom = message;
        conversation.step = 2;
        reply = "Quel est votre nom ?";

    } else if (conversation.step === 2) {
        conversation.prospect.nom = message;
        conversation.step = 3;
        reply = "Quel est votre numéro de téléphone ?";

    } else if (conversation.step === 3) {
        conversation.prospect.telephone = message;
        conversation.step = 4;
        reply = "Quelle est votre adresse email ?";

    } else if (conversation.step === 4) {
        conversation.prospect.email = message;
        conversation.step = 5;
        reply = "Dans quel quartier ou quelle ville recherchez-vous un bien ?";

    } else if (conversation.step === 5) {
        conversation.prospect.lieu = message;
        conversation.step = 6;
        reply = "Quel type de bien recherchez-vous ? Appartement, villa, maison, terrain, bureau ou commerce ?";

    } else if (conversation.step === 6) {
        conversation.prospect.type = message;
        conversation.step = 7;
        reply = "Est-ce pour un achat ou une location ?";

    } else if (conversation.step === 7) {
        conversation.prospect.operation = message;
        conversation.step = 8;

        if (message.toLowerCase().includes("achat")) {
            reply = "Quel est votre budget d'achat ?";
        } else {
            reply = "Quel est votre budget de location ?";
        }

    } else if (conversation.step === 8) {
        conversation.prospect.budget = message;
        conversation.prospect.date = new Date().toLocaleString("fr-FR");

        const prospectsPath = path.join(__dirname, "prospects.json");

        let prospects = [];

        if (fs.existsSync(prospectsPath)) {
            prospects = JSON.parse(
                fs.readFileSync(prospectsPath, "utf8")
            );
        }

        prospects.push(conversation.prospect);

        fs.writeFileSync(
            prospectsPath,
            JSON.stringify(prospects, null, 2)
        );

        const phoneClean = conversation.prospect.telephone.replace(/\D/g, "");
        const whatsappLink = "https://wa.me/" + phoneClean;
        const emailLink = "mailto:" + conversation.prospect.email;

        try {
            await transporter.sendMail({
                from: '"Immo Casa" <immobot-ze@outlook.fr>',
                to: process.env.EMAIL_TO,
                subject: "🏠 Nouveau prospect qualifié - Immo Casa Assistant",

                html: `
                <div style="font-family:Arial,sans-serif;max-width:650px;margin:auto;padding:24px;background:#f8fafc;">

                    <div style="background:white;border-radius:14px;padding:24px;border:1px solid #e5e7eb;">

                        <h2 style="color:#0f766e;margin-top:0;">
                            🏠 Nouveau prospect immobilier
                        </h2>

                        <p style="color:#475569;">
                            Un nouveau prospect vient de compléter le formulaire de recherche.
                        </p>

                        <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0;">

                        <h3 style="color:#111827;">👤 Informations client</h3>

                        <p style="line-height:1.8;">
                            <b>Prénom :</b> ${conversation.prospect.prenom}<br>
                            <b>Nom :</b> ${conversation.prospect.nom}<br>
                            <b>Téléphone :</b> ${conversation.prospect.telephone}<br>
                            <b>Email :</b> ${conversation.prospect.email}
                        </p>

                        <h3 style="color:#111827;">📍 Recherche immobilière</h3>

                        <p style="line-height:1.8;">
                            <b>Ville / Quartier :</b> ${conversation.prospect.lieu}<br>
                            <b>Type de bien :</b> ${conversation.prospect.type}<br>
                            <b>Projet :</b> ${conversation.prospect.operation}<br>
                            <b>Budget :</b> ${conversation.prospect.budget}
                        </p>

                        <div style="margin-top:24px;">

                            <a href="${whatsappLink}"
                               style="display:inline-block;background:#25D366;color:white;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold;margin-right:8px;">
                                💬 Contacter sur WhatsApp
                            </a>

                            <a href="${emailLink}"
                               style="display:inline-block;background:#0f766e;color:white;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">
                                ✉️ Envoyer un email
                            </a>

                        </div>

                        <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;">

                        <p style="color:#64748b;font-size:13px;">
                            Prospect généré automatiquement par Immo Casa Assistant<br>
                            Date : ${conversation.prospect.date}
                        </p>

                    </div>

                </div>
                `
            });

            console.log("✅ Email envoyé avec succès");

        } catch (error) {
            console.log("❌ Erreur email :", error.message);
        }

        reply =
            "Merci " +
            conversation.prospect.prenom +
            " ! Votre demande a bien été enregistrée. Un conseiller vous contactera prochainement.";

        delete conversations[userId];
    }

    res.json({
        reply: reply
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log("Serveur démarré sur le port " + PORT);
});