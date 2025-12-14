import express from "express";
import axios from "axios";
import bodyParser from "body-parser";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(bodyParser.urlencoded({ extended: true }));

app.listen(3000, () => {
  console.log("Server running at http://localhost:3000");
});


// STEP 1 — Redirect to Instagram OAuth (Instagram Login UI)
app.get("/auth/instagram", (req, res) => {
  const scopes = [
    "instagram_business_basic",
    "instagram_business_manage_messages",
    "instagram_business_manage_comments",
    "instagram_business_content_publish"
  ].join(",");

  const url =
    `https://api.instagram.com/oauth/authorize?` +
    `client_id=${process.env.APP_ID}&` +
    `redirect_uri=${encodeURIComponent(process.env.REDIRECT_URI+"/auth/instagram/callback")}&` +
    `scope=${scopes}&` +
    `response_type=code`;

  return res.redirect(url);
});

// STEP 2 — Instagram redirects back with ?code=
app.get("/auth/instagram/callback", async (req, res) => {
  const { code } = req.query;

  if (!code) {
    return res.status(400).send("Missing authorization code");
  }

  try {
    const tokenResponse = await axios.post(
      "https://api.instagram.com/oauth/access_token",
      new URLSearchParams({
        client_id: process.env.APP_ID,
        client_secret: process.env.APP_SECRET,
        grant_type: "authorization_code",
        redirect_uri: process.env.REDIRECT_URI+"/auth/instagram/callback",
        code
      }),
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" }
      }
    );

    const shortLivedToken = tokenResponse.data.access_token;
    const longLivedTokenData = await exchangeForLongLivedToken(shortLivedToken);

    return res.json({
      message: "Instagram long-lived access token created successfully",
      data: {
        shortLivedToken: tokenResponse.data,
        longLivedToken: longLivedTokenData
      }
    });

  } catch (error) {
    return res.status(500).json(error.response?.data || error);
  }
});


async function exchangeForLongLivedToken(shortLivedToken) {
  try {
    const response = await axios.get(
      "https://graph.instagram.com/access_token",
      {
        params: {
          grant_type: "ig_exchange_token",
          client_secret: process.env.APP_SECRET,
          access_token: shortLivedToken
        }
      }
    );
    return response.data;
  } catch (error) {
    throw new Error(`Failed to exchange token: ${error.response?.data?.error?.message || error.message}`);
  }
}