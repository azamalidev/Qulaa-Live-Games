import { Icon } from "../Icons";

/** Tells players that an admin has turned all games off. */
export default function MaintenanceNotice() {
  return (
    <section role="status" className="card mx-auto max-w-lg px-6 py-12 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold text-bg">
        <Icon name="tools" className="h-8 w-8" />
      </span>
      <h1 className="mt-5 text-2xl font-bold">Games are under maintenance</h1>
      <p className="mt-2 text-muted">
        We are working on them. Please check back soon. Your coins are safe.
      </p>
    </section>
  );
}
