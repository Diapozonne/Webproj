import type { EmploymentStatus, Role } from "@prisma/client"
import type { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      role: Role
      employmentStatus: EmploymentStatus
      sessionVersion: number
    } & DefaultSession["user"]
  }

  interface User {
    role: Role
    employmentStatus: EmploymentStatus
    sessionVersion: number
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role: Role
    employmentStatus: EmploymentStatus
    sessionVersion: number
  }
}
