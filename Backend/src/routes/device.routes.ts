import { Router } from 'express';
import { deleteDevice, postDevice, putDevice } from '../controllers/device.controller.js';
import { authMiddleware } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  deviceInstallIdParamSchema,
  registerDeviceBodySchema,
  updateDeviceBodySchema,
} from '../validators/device.validator.js';

const router = Router();

router.use(authMiddleware);
router.post('/', validate({ body: registerDeviceBodySchema }), postDevice);
router.put(
  '/:deviceInstallId',
  validate({ params: deviceInstallIdParamSchema, body: updateDeviceBodySchema }),
  putDevice,
);
router.delete(
  '/:deviceInstallId',
  validate({ params: deviceInstallIdParamSchema }),
  deleteDevice,
);

export default router;
