import Doctor from '../../models/Doctor.js';
import Appointment from '../../models/Appointment.js';
import DoctorLeave from '../../models/DoctorLeave.js';
import { isMongoConnected } from '../../config/db.js';
import { doctorsData } from '../../data/seedData.js';

export const getDoctorPortalDashboard = async (req, res, next) => {
  try {
    const doctorId = req.user.doctorId || '';
    const doctorProfileId = req.user.doctorProfileId || null;

    let profile = null;
    if (isMongoConnected) {
      if (doctorProfileId) {
        profile = await Doctor.findById(doctorProfileId);
      } else if (doctorId) {
        profile = await Doctor.findOne({ id: doctorId });
      }
    }
    if (!profile && doctorId) {
      profile = doctorsData.find((d) => d.id === doctorId) || null;
    }

    const todayStr = new Date().toISOString().split('T')[0];

    if (!isMongoConnected || !doctorId) {
      return res.status(200).json({
        success: true,
        data: {
          profile,
          todayDate: todayStr,
          counts: {
            today: 0,
            upcoming: 0,
            completed: 0,
            pending: 0,
            authorizedPatients: 0
          },
          todayAppointments: [],
          upcomingAppointments: [],
          leaves: []
        }
      });
    }

    const [appointments, leaves] = await Promise.all([
      Appointment.find({ doctorId }).sort({ date: -1, timeSlot: 1 }),
      DoctorLeave.find({ doctorId }).sort({ date: -1 }).limit(10)
    ]);

    const todayAppointments = appointments.filter(
      (a) => a.date === todayStr && a.status !== 'Cancelled'
    );
    const upcomingAppointments = appointments.filter(
      (a) => a.date >= todayStr && ['Pending', 'Confirmed', 'Rescheduled'].includes(a.status)
    );
    const completed = appointments.filter((a) => a.status === 'Completed');
    const pending = appointments.filter((a) => a.status === 'Pending');

    const patientKeys = new Set(
      appointments.map((a) => String(a.patientIdentityId || a.patientId || a.patientPhone || a.patientName))
    );

    return res.status(200).json({
      success: true,
      data: {
        profile,
        todayDate: todayStr,
        counts: {
          today: todayAppointments.length,
          upcoming: upcomingAppointments.length,
          completed: completed.length,
          pending: pending.length,
          authorizedPatients: patientKeys.size
        },
        todayAppointments: todayAppointments.slice(0, 15),
        upcomingAppointments: upcomingAppointments.slice(0, 15),
        leaves
      }
    });
  } catch (err) {
    next(err);
  }
};
