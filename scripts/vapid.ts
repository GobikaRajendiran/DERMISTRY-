import { generateVapidKeys } from '../server/services/webpush.ts';
const k = generateVapidKeys();
console.log(`Add these to .env (keep the private key secret):\nVAPID_PUBLIC_KEY=${k.publicKey}\nVAPID_PRIVATE_KEY=${k.privateKey}`);
