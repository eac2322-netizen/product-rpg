import { db } from './db'

const SEED_PRODUCTS = [
  { name: 'HydroSeal Pro', partNumber: 'HS-4420-A', category: 'Valves', description: 'High-pressure ball valve with ceramic seat', useCase: 'Used in main supply line shutoffs where pressure exceeds 150 PSI', notes: 'Available in 1/2" to 4" sizes' },
  { name: 'FlowGuard 200', partNumber: 'FG-200-BV', category: 'Valves', description: 'Butterfly valve with EPDM liner', useCase: 'Flow regulation in HVAC chilled water systems', notes: 'Rated for -20°F to 250°F' },
  { name: 'ThermoMax Exchanger', partNumber: 'TX-88-PLT', category: 'Heat Exchangers', description: 'Plate-and-frame heat exchanger, 88 plates', useCase: 'Process heating/cooling where fluids must remain separate', notes: 'Gasket compatible with glycol mixtures' },
  { name: 'AquaPure Filter', partNumber: 'AP-F1000', category: 'Filtration', description: 'Y-strainer with 40-mesh screen', useCase: 'Pre-filter protection for pumps and instrumentation', notes: 'Blow-down valve included' },
  { name: 'VortexPump 3500', partNumber: 'VP-3500-CI', category: 'Pumps', description: 'Cast-iron centrifugal pump, 3500 RPM', useCase: 'Circulating hot water in boiler systems up to 300 GPM', notes: 'Requires mechanical seal replacement every 3 years' },
  { name: 'PressureStat 60', partNumber: 'PS-060-SS', category: 'Controls', description: 'Stainless steel pressure switch, 0-60 PSI range', useCase: 'Safety shutoff trigger when system pressure exceeds setpoint', notes: 'SPDT contact, 15A rating' },
  { name: 'FlexConn 3/4"', partNumber: 'FC-750-SS', category: 'Fittings', description: 'Braided stainless steel flexible connector', useCase: 'Vibration isolation at pump connections', notes: 'Max 250°F, 250 PSI' },
  { name: 'TempProbe RTD', partNumber: 'TP-RTD-6IN', category: 'Controls', description: '6-inch immersion RTD temperature sensor, PT100', useCase: 'Pipe temperature sensing for BAS control points', notes: 'Requires thermowell for removal under pressure' },
]

let seeding = false

export async function seedIfEmpty() {
  if (seeding) return
  seeding = true
  const count = await db.products.count()
  if (count > 0) { seeding = false; return }

  const now = Date.now()
  for (const p of SEED_PRODUCTS) {
    const id = await db.products.add({ ...p, addedAt: now })
    await db.cardProgress.add({
      productId: id,
      category: p.category,
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      dueDate: now,
      lastReviewDate: null,
      lastRating: null,
    })
  }
  seeding = false
}
