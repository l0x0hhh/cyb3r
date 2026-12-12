// @ts-check
// 只保留详情和操作反馈所用的动效，目录在首次渲染时就定位。
import { AnimatePresence, motion } from 'motion-v';

export const borrowMotionComponents = {
  AnimatePresence,
  MotionArticle: motion.article,
  MotionDiv: motion.div
};
