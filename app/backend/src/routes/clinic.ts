import { Router } from 'express';
import type { Config } from '../config.ts';
import type { Db } from '../db.ts';
import { currentUser, requireRole } from '../middleware.ts';
import * as schemas from '../schemas.ts';
import * as appointments from '../services/appointments.ts';
import * as doctors from '../services/doctors.ts';

/** Everything here is for signed-in users. */
export function clinicRoutes(db: Db, { timeZone }: Config): Router {
  const router = Router();

  router.get('/doctors', async (_req, res) => {
    res.json(await doctors.listDoctors(db));
  });
  router.get('/doctors/:id/slots', async (req, res) => {
    const doctorId = schemas.id.parse(req.params.id);
    res.json(await doctors.listSlots(db, doctorId, schemas.day.parse(req.query.day), timeZone));
  });

  router.get('/appointments', async (req, res) => {
    const filter = schemas.appointmentFilter.parse(req.query);
    res.json(await appointments.listAppointments(db, currentUser(res), filter, timeZone));
  });
  router.post('/appointments', requireRole('patient'), async (req, res) => {
    const id = await appointments.book(db, currentUser(res), schemas.booking.parse(req.body), timeZone);
    res.status(201).json({ id });
  });
  router.patch('/appointments/:id', async (req, res) => {
    const id = schemas.id.parse(req.params.id);
    await appointments.changeStatus(db, currentUser(res), id, schemas.appointmentChange.parse(req.body), timeZone);
    res.sendStatus(204);
  });

  router.get('/working-hours', requireRole('doctor'), async (_req, res) => {
    res.json(await doctors.getWorkingHours(db, currentUser(res).id));
  });
  router.put('/working-hours', requireRole('doctor'), async (req, res) => {
    await doctors.setWorkingHours(db, currentUser(res).id, schemas.workingHours.parse(req.body));
    res.sendStatus(204);
  });

  const admin = Router();
  admin.use(requireRole('admin'));
  admin.get('/summary', async (_req, res) => {
    res.json(await appointments.summary(db, timeZone));
  });
  admin.get('/doctors', async (_req, res) => {
    res.json(await doctors.listDoctors(db, { includeInactive: true }));
  });
  admin.post('/doctors', async (req, res) => {
    res.status(201).json(await doctors.addDoctor(db, schemas.newDoctor.parse(req.body)));
  });
  admin.patch('/doctors/:id', async (req, res) => {
    const { active } = schemas.doctorState.parse(req.body);
    await doctors.setDoctorActive(db, schemas.id.parse(req.params.id), active);
    res.sendStatus(204);
  });
  router.use('/admin', admin);

  return router;
}
