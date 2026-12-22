import { listCarCards } from "@/lib/db/cars";
import { warmBatteryStress } from "@/lib/db/batteryStress";

/** Run the slow queries once at startup so the first visitor does not wait for them. */
export async function warmCache(): Promise<void> {
  try {
    const cars = await listCarCards();
    await warmBatteryStress(cars.map((car) => car.id));
  } catch (err) {
    console.error("cache warm-up failed", err instanceof Error ? err.message : err);
  }
}
