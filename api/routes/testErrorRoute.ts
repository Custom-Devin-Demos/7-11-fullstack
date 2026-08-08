import express from "express";

const router = express.Router();

router.get("/", () => {
  throw new Error("TEST ERROR");
});

export default router;
