# DALGOM V9 — Deploy on Render
Use branch **dalgom-v9-webapp** in this repository. Keep the original Claude branch unchanged.
Render Dashboard > New > Web Service > connect this repository. Runtime Python, branch dalgom-v9-webapp, root directory blank.
Build: pip install -r requirements.txt
Start: gunicorn --bind 0.0.0.0:$PORT --timeout 250 --workers 1 --threads 2 app:app
Health check: /health
Set `APP_PASSWORD` and `SESSION_SECRET` on Render. For chat, weekly content, and AI photo editing, set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` from [Workers AI REST API](https://developers.cloudflare.com/workers-ai/get-started/rest-api/). Use a Workers Free account for the hard daily allowance. Store the token only as a Render environment variable.

Open the Render URL and sign in. Use **Giao việc** or **Nội dung**, or open **Studio poster** and select **Chỉnh ảnh AI**. Upload a JPG, PNG, or WebP and describe the edit. Cloudflare returns the result in Studio for review and PNG download.
iPhone: Safari > Share > Add to Home Screen > Open as Web App (if shown) > Add. Android: Chrome > menu > Install app / Add to Home screen.
The server forwards images submitted in the AI mode to Workers AI and does not save them. AI edits can change logo and product details, so check the result before publishing. Studio drafts are saved in the browser. Local tone and poster tools are available when the AI allowance is exhausted.
