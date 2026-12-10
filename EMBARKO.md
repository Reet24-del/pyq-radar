# PYQ Radar on Embarko

This branch (embarko) is the build of [PYQ Radar](README.md) that is hosted on [Embarko](https://embarko.ai) for the
[Embarko Student Challenge](https://embarko.ai/challenge). It differs from main only in the footer line
("Hosted on Embarko ... #DeployWithEmbarko"), this file and scripts/embarko-deploy.sh. The GitHub Pages site built from main is unchanged.

- The app is a static Vite build, so it is sent as the contents of dist/ and served as a website; no server is needed.
- The AI model (all-MiniLM-L6-v2, about 45 MB) and the ONNX runtime are fetched by the visitor's browser from Hugging Face and jsDelivr on first use. Embarko's Content-Security-Policy allows https:, so this works.
- Deploy it yourself with scripts/embarko-deploy.sh my-app-name (it uses the public Embarko HTTP API; without an Embarko key the app is removed after 24 hours).

Built by Reet Singh. MIT licence.
