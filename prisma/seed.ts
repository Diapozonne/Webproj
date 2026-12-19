import { PrismaClient, type OrderStatus, type Role } from "@prisma/client"
import { hash } from "bcryptjs"
import { DEFAULT_MATRIX } from "../src/lib/permissions"

const prisma = new PrismaClient()
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000)
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 3600 * 1000)

async function reset() {
  await prisma.notification.deleteMany()
  await prisma.disciplinaryNote.deleteMany()
  await prisma.invitation.deleteMany()
  await prisma.auditLog.deleteMany()
  await prisma.review.deleteMany()
  await prisma.payout.deleteMany()
  await prisma.message.deleteMany()
  await prisma.orderMedia.deleteMany()
  await prisma.orderStatusHistory.deleteMany()
  await prisma.orderAssignment.deleteMany()
  await prisma.order.deleteMany()
  await prisma.masterDocument.deleteMany()
  await prisma.masterSpecialization.deleteMany()
  await prisma.masterProfile.deleteMany()
  await prisma.staffProfile.deleteMany()
  await prisma.clientProfile.deleteMany()
  await prisma.address.deleteMany()
  await prisma.user.deleteMany()
  await prisma.faultType.deleteMany()
  await prisma.tariff.deleteMany()
  await prisma.serviceCategory.deleteMany()
  await prisma.zone.deleteMany()
  await prisma.rolePermission.deleteMany()
  await prisma.platformSetting.deleteMany()
}

async function trail(orderId: string, statuses: OrderStatus[], actorId: string, start: Date) {
  let previous: OrderStatus | null = null
  for (const [index, status] of statuses.entries()) {
    await prisma.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: previous,
        toStatus: status,
        actorId,
        createdAt: new Date(start.getTime() + index * 15 * 60 * 1000),
        comment: index === statuses.length - 1 ? "Демо-сценарий" : null,
      },
    })
    previous = status
  }
}

async function main() {
  await reset()
  const passwordHash = await hash("demo1234", 10)

  await prisma.platformSetting.create({
    data: {
      id: "default",
      companyName: "FOVорит",
      commissionPercent: 20,
      assignmentTimeoutMinutes: 5,
      slaResponseMinutes: 15,
      slaCompleteHours: 24,
      autoAssignEnabled: true,
      maxMasterLoad: 3,
    },
  })
  await prisma.rolePermission.createMany({
    data: (Object.entries(DEFAULT_MATRIX) as [Role, string[]][]).flatMap(([role, permissions]) =>
      permissions.map((permission) => ({ role, permission })),
    ),
  })

  const categories = {
    phones: await prisma.serviceCategory.create({
      data: {
        name: "Смартфоны и планшеты",
        slug: "phones",
        description: "Экраны, батареи, залитие, разъёмы",
        faults: { create: [{ name: "Не включается" }, { name: "Разбит экран" }, { name: "Не заряжается" }] },
      },
      include: { faults: true },
    }),
    laptops: await prisma.serviceCategory.create({
      data: {
        name: "Ноутбуки и ПК",
        slug: "laptops",
        description: "Не стартует, перегрев, разъёмы",
        faults: { create: [{ name: "Не включается" }, { name: "Перегревается" }, { name: "Нет изображения" }] },
      },
      include: { faults: true },
    }),
    appliances: await prisma.serviceCategory.create({
      data: {
        name: "Крупная бытовая техника",
        slug: "appliances",
        description: "Стиральные машины, холодильники",
        faults: { create: [{ name: "Не сливает" }, { name: "Не морозит" }, { name: "Течёт" }] },
      },
      include: { faults: true },
    }),
    tv: await prisma.serviceCategory.create({
      data: {
        name: "Телевизоры и аудио",
        slug: "tv",
        description: "Изображение, звук, подсветка",
        faults: { create: [{ name: "Нет звука" }, { name: "Полосы на экране" }] },
      },
      include: { faults: true },
    }),
  }

  const tariffs = [
    ["Диагностика смартфона", categories.phones.id, 900],
    ["Ремонт ноутбука", categories.laptops.id, 2500],
    ["Выезд по крупной технике", categories.appliances.id, 1500],
    ["Ремонт телевизора", categories.tv.id, 2000],
  ] as const
  for (const [name, categoryId, basePrice] of tariffs) {
    await prisma.tariff.create({ data: { name, categoryId, basePrice, urgentMultiplier: 1.5, emergencyMultiplier: 2 } })
  }

  const zones = {
    center: await prisma.zone.create({ data: { city: "Новосибирск", name: "Центр", lat: 55.03, lng: 82.92, radiusKm: 8 } }),
    lenin: await prisma.zone.create({ data: { city: "Новосибирск", name: "Ленинский", lat: 54.985, lng: 82.89, radiusKm: 8 } }),
    kalin: await prisma.zone.create({ data: { city: "Новосибирск", name: "Калининский", lat: 55.07, lng: 82.95, radiusKm: 7 } }),
  }

  async function user(input: { email: string; name: string; phone: string; role: Role; employmentStatus?: "PENDING" | "ACTIVE" | "ON_LEAVE" | "TERMINATED" }) {
    return prisma.user.create({
      data: { ...input, passwordHash, employmentStatus: input.employmentStatus ?? "ACTIVE" },
    })
  }

  const anna = await user({ email: "anna@nado.local", name: "Анна Клиентова", phone: "+7 913 000-11-22", role: "CLIENT" })
  const oleg = await user({ email: "oleg@nado.local", name: "Олег Смирнов", phone: "+7 913 000-33-44", role: "CLIENT" })
  const ivan = await user({ email: "ivan@nado.local", name: "Иван Петров", phone: "+7 913 100-01-01", role: "MASTER" })
  const sergey = await user({ email: "sergey@nado.local", name: "Сергей Волков", phone: "+7 913 100-02-02", role: "MASTER" })
  const marina = await user({ email: "marina@nado.local", name: "Марина Соколова", phone: "+7 913 100-03-03", role: "MASTER" })
  const pavel = await user({ email: "pavel@nado.local", name: "Павел Орлов", phone: "+7 913 100-04-04", role: "MASTER" })
  const denis = await user({ email: "denis@nado.local", name: "Денис Кузнецов", phone: "+7 913 100-05-05", role: "MASTER", employmentStatus: "PENDING" })
  const olga = await user({ email: "olga@nado.local", name: "Ольга Лебедева", phone: "+7 913 200-01-01", role: "LOGIST" })
  const kirill = await user({ email: "kirill@nado.local", name: "Кирилл Админов", phone: "+7 913 200-02-02", role: "ADMIN" })
  const elena = await user({ email: "elena@nado.local", name: "Елена Директорова", phone: "+7 913 200-03-03", role: "DIRECTOR" })

  await prisma.clientProfile.createMany({ data: [{ userId: anna.id }, { userId: oleg.id }] })
  await prisma.staffProfile.create({ data: { userId: olga.id, title: "Старший логист", team: "Смена день", hiredAt: daysAgo(400) } })
  await prisma.staffProfile.create({ data: { userId: kirill.id, title: "Операционный администратор", team: "Офис", hiredAt: daysAgo(500) } })
  await prisma.staffProfile.create({ data: { userId: elena.id, title: "Директор сервиса", team: "Управление", hiredAt: daysAgo(900) } })

  const marinaProfile = await prisma.masterProfile.create({
    data: {
      userId: marina.id,
      level: "EXPERT",
      rating: 4.9,
      reviewCount: 1,
      hourlyRate: 2200,
      serviceRadiusKm: 15,
      zoneId: zones.center.id,
      team: "Бригада Центр",
      onlineStatus: "BUSY",
      lat: 55.028,
      lng: 82.918,
      hiredAt: daysAgo(700),
      bio: "Ноутбуки и сложная пайка.",
      documents: { create: [{ title: "Сертификат компонентного ремонта", verified: true }] },
      specializations: { create: [{ categoryId: categories.laptops.id }] },
    },
  })
  await prisma.masterProfile.create({
    data: {
      userId: ivan.id,
      level: "SENIOR",
      rating: 4.8,
      reviewCount: 0,
      hourlyRate: 1800,
      serviceRadiusKm: 12,
      zoneId: zones.center.id,
      team: "Бригада Центр",
      onlineStatus: "ONLINE",
      lat: 55.034,
      lng: 82.925,
      hiredAt: daysAgo(320),
      mentorId: marinaProfile.id,
      bio: "Смартфоны и ноутбуки, выезд по центру.",
      documents: { create: [{ title: "Паспорт", verified: true }, { title: "Допуск к пайке", verified: true }] },
      specializations: { create: [{ categoryId: categories.phones.id }, { categoryId: categories.laptops.id }] },
    },
  })
  await prisma.masterProfile.create({
    data: {
      userId: sergey.id,
      level: "MIDDLE",
      rating: 4.7,
      hourlyRate: 1600,
      serviceRadiusKm: 14,
      zoneId: zones.lenin.id,
      team: "Бригада Левый берег",
      onlineStatus: "BUSY",
      lat: 55.0,
      lng: 82.9,
      hiredAt: daysAgo(210),
      documents: { create: [{ title: "Удостоверение по бытовой технике", verified: true }] },
      specializations: { create: [{ categoryId: categories.appliances.id }] },
    },
  })
  await prisma.masterProfile.create({
    data: {
      userId: pavel.id,
      level: "JUNIOR",
      rating: 4.4,
      hourlyRate: 1400,
      serviceRadiusKm: 10,
      zoneId: zones.kalin.id,
      team: "Бригада Калининский",
      onlineStatus: "OFFLINE",
      lat: 55.068,
      lng: 82.948,
      hiredAt: daysAgo(80),
      documents: { create: [{ title: "Паспорт", verified: true }] },
      specializations: { create: [{ categoryId: categories.tv.id }] },
    },
  })
  await prisma.masterProfile.create({
    data: {
      userId: denis.id,
      level: "JUNIOR",
      rating: 5,
      hourlyRate: 1300,
      serviceRadiusKm: 8,
      zoneId: zones.center.id,
      team: "Бригада Центр",
      onlineStatus: "OFFLINE",
      hiredAt: daysAgo(2),
      mentorId: marinaProfile.id,
      bio: "Ждёт верификации директора.",
      documents: { create: [{ title: "Паспорт", verified: false }] },
      specializations: { create: [{ categoryId: categories.phones.id }] },
    },
  })

  const annaHome = await prisma.address.create({
    data: { userId: anna.id, label: "Дом", city: "Новосибирск", street: "Красный проспект, 17", lat: 55.0303, lng: 82.9204, isDefault: true },
  })
  const olegHome = await prisma.address.create({
    data: { userId: oleg.id, label: "Квартира", city: "Новосибирск", street: "ул. Ленина, 21", lat: 55.0415, lng: 82.9346, isDefault: true },
  })

  const fresh = await prisma.order.create({
    data: {
      clientId: anna.id,
      categoryId: categories.phones.id,
      faultTypeId: categories.phones.faults[0].id,
      addressId: annaHome.id,
      addressLine: "Новосибирск, Красный проспект, 17",
      lat: 55.0303,
      lng: 82.9204,
      description: "Телефон утонул, не включается и не заряжается. Нужен срочный выезд.",
      urgency: "EMERGENCY",
      budget: 7000,
      status: "NEW",
      createdAt: minutesAgo(8),
      slaDeadline: new Date(Date.now() + 7 * 60 * 1000),
    },
  })
  await trail(fresh.id, ["NEW"], anna.id, minutesAgo(8))

  const washer = await prisma.order.create({
    data: {
      clientId: oleg.id,
      logistId: olga.id,
      categoryId: categories.appliances.id,
      faultTypeId: categories.appliances.faults[0].id,
      addressId: olegHome.id,
      addressLine: "Новосибирск, ул. Ленина, 21",
      lat: 55.0415,
      lng: 82.9346,
      description: "Стиральная машина гудит и не сливает воду.",
      urgency: "URGENT",
      status: "PROCESSING",
      createdAt: minutesAgo(50),
      slaDeadline: minutesAgo(35),
    },
  })
  await trail(washer.id, ["NEW", "PROCESSING"], olga.id, minutesAgo(50))

  const screen = await prisma.order.create({
    data: {
      clientId: oleg.id,
      logistId: olga.id,
      categoryId: categories.phones.id,
      faultTypeId: categories.phones.faults[1].id,
      addressId: olegHome.id,
      addressLine: "Новосибирск, ул. Ленина, 21",
      lat: 55.0415,
      lng: 82.9346,
      description: "Разбит экран телефона, тач местами не отвечает.",
      urgency: "NORMAL",
      budget: 6000,
      status: "ASSIGNED",
      masterId: ivan.id,
      assignedAt: minutesAgo(10),
      createdAt: minutesAgo(25),
      slaDeadline: minutesAgo(10),
    },
  })
  await prisma.orderAssignment.create({
    data: {
      orderId: screen.id,
      masterId: ivan.id,
      logistId: olga.id,
      mode: "MANUAL",
      state: "PENDING",
      distanceKm: 1.2,
      expiresAt: new Date(Date.now() + 20 * 60 * 1000),
    },
  })
  await trail(screen.id, ["NEW", "PROCESSING", "ASSIGNED"], olga.id, minutesAgo(25))

  const pool = await prisma.order.create({
    data: {
      clientId: oleg.id,
      logistId: olga.id,
      categoryId: categories.phones.id,
      faultTypeId: categories.phones.faults[2].id,
      addressId: olegHome.id,
      addressLine: "Новосибирск, ул. Ленина, 21",
      lat: 55.042,
      lng: 82.93,
      description: "Планшет не заряжается, кабель точно рабочий.",
      urgency: "URGENT",
      status: "POOL",
      assignedAt: minutesAgo(18),
      createdAt: minutesAgo(30),
      slaDeadline: minutesAgo(15),
    },
  })
  await prisma.orderAssignment.create({ data: { orderId: pool.id, logistId: olga.id, mode: "POOL", state: "PENDING" } })
  await trail(pool.id, ["NEW", "PROCESSING", "POOL"], olga.id, minutesAgo(30))

  const fridge = await prisma.order.create({
    data: {
      clientId: oleg.id,
      logistId: olga.id,
      masterId: sergey.id,
      categoryId: categories.appliances.id,
      faultTypeId: categories.appliances.faults[1].id,
      addressId: olegHome.id,
      addressLine: "Новосибирск, ул. Геодезическая, 4",
      lat: 54.985,
      lng: 82.89,
      description: "Холодильник перестал морозить, компрессор щёлкает.",
      urgency: "URGENT",
      status: "ON_THE_WAY",
      agreedPrice: 4500,
      priceStatus: "APPROVED",
      assignedAt: minutesAgo(40),
      acceptedAt: minutesAgo(35),
      createdAt: minutesAgo(70),
      slaDeadline: minutesAgo(55),
    },
  })
  await trail(fridge.id, ["NEW", "PROCESSING", "ASSIGNED", "ACCEPTED", "ON_THE_WAY"], sergey.id, minutesAgo(70))
  await prisma.message.createMany({
    data: [
      { orderId: fridge.id, senderId: oleg.id, body: "Подъезд со двора, домофон 21.", createdAt: minutesAgo(20) },
      { orderId: fridge.id, senderId: sergey.id, body: "Еду, буду примерно через 15 минут.", createdAt: minutesAgo(12) },
    ],
  })

  const laptop = await prisma.order.create({
    data: {
      clientId: anna.id,
      logistId: olga.id,
      masterId: marina.id,
      categoryId: categories.laptops.id,
      faultTypeId: categories.laptops.faults[0].id,
      addressId: annaHome.id,
      addressLine: "Новосибирск, Красный проспект, 17",
      lat: 55.0303,
      lng: 82.9204,
      description: "Ноутбук не включается, индикатор питания моргает.",
      urgency: "NORMAL",
      status: "DIAGNOSIS_DONE",
      agreedPrice: 8400,
      priceStatus: "PROPOSED",
      assignedAt: minutesAgo(180),
      acceptedAt: minutesAgo(170),
      createdAt: minutesAgo(200),
      slaDeadline: minutesAgo(185),
    },
  })
  await trail(laptop.id, ["NEW", "PROCESSING", "ASSIGNED", "ACCEPTED", "ON_THE_WAY", "ARRIVED", "DIAGNOSING", "DIAGNOSIS_DONE"], marina.id, minutesAgo(200))
  await prisma.message.create({
    data: { orderId: laptop.id, senderId: marina.id, body: "Нужна замена разъёма питания. Стоимость 8400 ₽.", createdAt: minutesAgo(15) },
  })

  const closed = await prisma.order.create({
    data: {
      clientId: anna.id,
      logistId: olga.id,
      masterId: marina.id,
      categoryId: categories.laptops.id,
      faultTypeId: categories.laptops.faults[1].id,
      addressId: annaHome.id,
      addressLine: "Новосибирск, Красный проспект, 17",
      lat: 55.0303,
      lng: 82.9204,
      description: "Ноутбук сильно грелся и выключался под нагрузкой.",
      urgency: "NORMAL",
      status: "CLOSED",
      agreedPrice: 4500,
      priceStatus: "APPROVED",
      commission: 900,
      masterPayout: 3600,
      assignedAt: daysAgo(8),
      acceptedAt: daysAgo(8),
      completedAt: daysAgo(7),
      closedAt: daysAgo(7),
      createdAt: daysAgo(9),
      slaDeadline: daysAgo(9),
    },
  })
  await trail(closed.id, ["NEW", "PROCESSING", "ASSIGNED", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "HANDED_OVER", "CLOSED"], marina.id, daysAgo(9))
  await prisma.review.create({
    data: { orderId: closed.id, authorId: anna.id, masterId: marina.id, rating: 5, text: "Быстро почистили и заменили термопасту, больше не греется.", status: "PUBLISHED", createdAt: daysAgo(7) },
  })
  await prisma.payout.create({
    data: { orderId: closed.id, masterId: marina.id, gross: 4500, commission: 900, net: 3600, status: "PAID", paidAt: daysAgo(5), createdAt: daysAgo(7) },
  })

  const dispute = await prisma.order.create({
    data: {
      clientId: oleg.id,
      logistId: olga.id,
      masterId: pavel.id,
      categoryId: categories.tv.id,
      faultTypeId: categories.tv.faults[0].id,
      addressId: olegHome.id,
      addressLine: "Новосибирск, ул. Богдана Хмельницкого, 2",
      lat: 55.055,
      lng: 82.912,
      description: "После ремонта телевизора пропал звук.",
      urgency: "NORMAL",
      status: "DISPUTED",
      agreedPrice: 3200,
      priceStatus: "APPROVED",
      createdAt: daysAgo(3),
      assignedAt: daysAgo(3),
      acceptedAt: daysAgo(3),
      slaDeadline: daysAgo(3),
    },
  })
  await trail(dispute.id, ["NEW", "ASSIGNED", "ACCEPTED", "IN_PROGRESS", "HANDED_OVER", "DISPUTED"], oleg.id, daysAgo(3))

  await prisma.disciplinaryNote.create({
    data: { userId: pavel.id, authorId: elena.id, body: "По спору с телевизором: разобрать причину повторного выезда до конца недели.", createdAt: daysAgo(1) },
  })
  await prisma.invitation.create({
    data: { email: denis.email, role: "MASTER", token: "demo-denis-invite", expiresAt: new Date(Date.now() + 5 * 24 * 3600 * 1000), createdById: elena.id },
  })
  await prisma.auditLog.createMany({
    data: [
      { actorId: elena.id, action: "USER_VERIFIED", entityType: "User", entityId: ivan.id, summary: "Елена Директорова верифицировала Ивана Петрова", critical: true, createdAt: daysAgo(300) },
      { actorId: elena.id, action: "USER_HIRED", entityType: "User", entityId: denis.id, summary: "Елена Директорова добавила мастера Дениса Кузнецова", critical: true, createdAt: daysAgo(2) },
      { actorId: marina.id, action: "ORDER_STATUS_CHANGED", entityType: "Order", entityId: closed.id, summary: "Закрыт заказ по чистке ноутбука", createdAt: daysAgo(7) },
    ],
  })
  await prisma.notification.create({
    data: {
      userId: anna.id,
      title: "Диагностика ноутбука завершена",
      body: "Марина предложила стоимость 8400 ₽. Её нужно согласовать.",
      href: `/client/orders/${laptop.id}`,
      deliveryNote: "email:demo-queued; sms:demo-queued",
    },
  })
  await prisma.notification.create({
    data: {
      userId: olga.id,
      title: `Новый заказ FV-${String(fresh.number).padStart(4, "0")}`,
      body: "Телефон после воды, авария, центр города.",
      href: `/logist/orders/${fresh.id}`,
      deliveryNote: "email:demo-queued; sms:demo-queued",
    },
  })

  console.log("Демо-данные готовы. Пароль для всех аккаунтов: demo1234")
  console.log("Сквозной заказ:", fresh.id)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
