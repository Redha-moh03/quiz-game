import mongoose from "mongoose";

export const clean = (v) => (typeof v === "string" ? v.trim() : "");
export const validId = (id) => mongoose.isValidObjectId(id);
export { FLAG_CODE_RX } from "./text.js";
export const iconOk = (icon) => [...new Intl.Segmenter().segment(icon)].length <= 4;
export const MEDIA_ID = /^[a-f0-9]{24}$/;
// duplicate-key error (MongoDB sends code 11000; compatible servers may only send a message)
export const isDup = (e) => e?.code === 11000 || /E11000|duplicate key/i.test(e?.message || "");
