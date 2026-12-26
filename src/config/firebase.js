
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const serviceAccount = require(
  "./ecommerce-customer-auth-firebase-adminsdk-fbsvc-b7498d2f89.json"
);

const firebaseApp =
  getApps().length === 0
    ? initializeApp({
        credential: cert(serviceAccount),
      })
    : getApps()[0];

export const firebaseAuth = getAuth(firebaseApp);

export default firebaseApp;
