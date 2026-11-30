import { getLocalActor } from "@/lib/local-context";
import { prisma } from "@/lib/prisma";
import ProfileForm from "@/components/profile-form";

export default async function PatientProfilePage() {
  const actor = await getLocalActor("PATIENT");
  const patient = await prisma.patient
    .findFirst({ where: { OR: [{ userId: actor.id }, { createdById: actor.id }] } })
    .catch(() => null);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900">Patient Preferences</h1>
      <p className="mt-1 text-sm text-neutral-500">Local patient details saved directly on this device without account credentials.</p>

      <div className="mt-6 max-w-lg">
        <ProfileForm
          name={actor.name}
          age={patient?.age}
          gender={patient?.gender}
          contactNumber={patient?.contactNumber ?? undefined}
          isPatient={true}
        />
      </div>
    </div>
  );
}
