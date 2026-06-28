"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import { AllocationStatus, ApprovalStatus } from "../generated/prisma";
import { z } from "zod";

// Zod validations
const AllocationItemSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  allocationPercentage: z.number().min(1).max(100, "Percentage must be between 1 and 100"),
  reportingManagerId: z.string().min(1, "Reporting manager is required"),
});

const AllocationsSchema = z.array(AllocationItemSchema);

const ResourceRequestSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  designationId: z.string().min(1, "Designation is required"),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  experienceYears: z.number().int().min(0, "Experience years must be non-negative"),
  requestedById: z.string().min(1, "Requesting manager is required"),
  priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
});

export async function getTMGDashboardData() {
  try {
    const allEmployees = await prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: {
          some: {
            role: {
              name: "Employee",
            },
          },
        },
      },
      include: {
        employeeAllocations: {
          where: {
            isActive: true,
          },
        },
      },
    });

    let benchCount = 0;
    let allocatedCount = 0;
    let availableCount = 0;

    for (const emp of allEmployees) {
      const activeAllocations = emp.employeeAllocations;
      
      // Calculate total active project allocation percentage
      const totalAllocated = activeAllocations.reduce((acc, curr) => {
        return acc + Number(curr.allocationPercentage || 0);
      }, 0);

      if (totalAllocated === 0) {
        benchCount++;
        availableCount++;
      } else if (totalAllocated < 100) {
        allocatedCount++;
        availableCount++; // partially available
      } else {
        allocatedCount++;
      }
    }

    const pendingRequestsCount = await prisma.resourceRequest.count({
      where: {
        status: ApprovalStatus.PENDING,
        isActive: true,
      },
    });

    // Upcoming releases (allocations ending in next 30 days)
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    const upcomingReleasesCount = await prisma.employeeAllocation.count({
      where: {
        isActive: true,
        allocationStatus: AllocationStatus.PROJECT,
        endDate: {
          gte: new Date(),
          lte: thirtyDaysFromNow,
        },
      },
    });

    return {
      success: true,
      data: {
        availableEmployees: availableCount,
        benchEmployees: benchCount,
        allocatedEmployees: allocatedCount,
        pendingRequests: pendingRequestsCount,
        upcomingReleases: upcomingReleasesCount,
      },
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getBenchEmployees() {
  try {
    // A user is on the bench if they are an active Employee and their active project allocation is < 100%
    const employees = await prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: {
          some: {
            role: {
              name: "Employee",
            },
          },
        },
      },
      include: {
        designation: true,
        department: true,
        employeeAllocations: {
          where: {
            isActive: true,
          },
          include: {
            project: true,
          },
        },
      },
      orderBy: {
        firstName: "asc",
      },
    });

    const benchEmployees = employees.map((emp) => {
      const activeAllocations = emp.employeeAllocations.map(alloc => ({
        ...alloc,
        allocationPercentage: Number(alloc.allocationPercentage)
      }));
      const totalAllocated = activeAllocations.reduce((acc, curr) => {
        return acc + Number(curr.allocationPercentage || 0);
      }, 0);

      return {
        ...emp,
        employeeAllocations: activeAllocations,
        totalAllocatedPercentage: totalAllocated,
        isBench: totalAllocated < 100,
      };
    }).filter(emp => emp.isBench);

    return { success: true, data: benchEmployees };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateBenchStatus(
  userId: string,
  status: string,
  skills?: string,
  benchStartDate?: string
) {
  try {
    const updateData: any = {
      benchStatus: status,
    };
    if (skills !== undefined) {
      updateData.skills = skills;
    }
    if (benchStartDate) {
      updateData.benchStartDate = new Date(benchStartDate);
    } else if (benchStartDate === null) {
      updateData.benchStartDate = null;
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });

    revalidatePath("/dashboard/tmg/bench");
    return { success: true, data: updatedUser };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function upsertEmployeeAllocations(
  employeeId: string,
  allocationsInput: { projectId: string; allocationPercentage: number; reportingManagerId: string; startDate: string; endDate?: string | null }[]
) {
  try {
    // Validate total percentage
    const totalPercentage = allocationsInput.reduce((sum, item) => sum + item.allocationPercentage, 0);
    if (totalPercentage > 100) {
      return { success: false, error: "Total allocation percentage cannot exceed 100%." };
    }

    // Wrap in a transaction
    await prisma.$transaction(async (tx) => {
      // 1. Deactivate current active allocations
      await tx.employeeAllocation.updateMany({
        where: {
          employeeId,
          isActive: true,
        },
        data: {
          isActive: false,
        },
      });

      // 2. Insert new allocations
      for (const item of allocationsInput) {
        await tx.employeeAllocation.create({
          data: {
            employeeId,
            projectId: item.projectId,
            reportingManagerId: item.reportingManagerId,
            allocationPercentage: item.allocationPercentage,
            allocationStatus: AllocationStatus.PROJECT,
            startDate: new Date(item.startDate),
            endDate: item.endDate ? new Date(item.endDate) : null,
            isActive: true,
          },
        });
      }

      // 3. If total allocated is less than 100%, employee has a bench component
      if (totalPercentage < 100) {
        // Find TMG lead or standard manager for default reporting on the bench
        const defaultTMGUser = await tx.user.findFirst({
          where: {
            userRoles: {
              some: {
                role: {
                  name: "TMG",
                },
              },
            },
          },
        });
        
        await tx.employeeAllocation.create({
          data: {
            employeeId,
            projectId: null, // Bench has no project
            reportingManagerId: defaultTMGUser?.id || employeeId, // reports to TMG lead or self-reports on bench
            allocationPercentage: 100 - totalPercentage,
            allocationStatus: AllocationStatus.BENCH,
            startDate: new Date(),
            isActive: true,
          },
        });

        // Set User fields
        await tx.user.update({
          where: { id: employeeId },
          data: {
            benchStatus: "AVAILABLE",
            benchStartDate: new Date(),
          },
        });
      } else {
        // Fully allocated, clear bench status
        await tx.user.update({
          where: { id: employeeId },
          data: {
            benchStatus: null,
            benchStartDate: null,
          },
        });
      }
    });

    revalidatePath("/dashboard/tmg/allocation");
    revalidatePath("/dashboard/tmg/bench");
    revalidatePath("/dashboard/tmg/projects");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function releaseEmployee(allocationId: string) {
  try {
    const allocation = await prisma.employeeAllocation.findUnique({
      where: { id: allocationId },
      include: { employee: true },
    });

    if (!allocation) {
      return { success: false, error: "Allocation record not found." };
    }

    await prisma.$transaction(async (tx) => {
      // Deactivate current allocation
      await tx.employeeAllocation.update({
        where: { id: allocationId },
        data: {
          isActive: false,
          allocationStatus: AllocationStatus.RELEASED,
          endDate: new Date(),
        },
      });

      // Find TMG manager for bench allocation
      const defaultTMGUser = await tx.user.findFirst({
        where: {
          userRoles: {
            some: {
              role: {
                name: "TMG",
              },
            },
          },
        },
      });

      // Place entirely on bench (100% bench allocation)
      await tx.employeeAllocation.create({
        data: {
          employeeId: allocation.employeeId,
          projectId: null,
          reportingManagerId: defaultTMGUser?.id || allocation.employeeId,
          allocationPercentage: 100,
          allocationStatus: AllocationStatus.BENCH,
          startDate: new Date(),
          isActive: true,
        },
      });

      // Update employee status to Bench
      await tx.user.update({
        where: { id: allocation.employeeId },
        data: {
          benchStatus: "AVAILABLE",
          benchStartDate: new Date(),
        },
      });
    });

    revalidatePath("/dashboard/tmg/projects");
    revalidatePath("/dashboard/tmg/bench");
    revalidatePath("/dashboard/tmg/allocation");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getResourceRequests() {
  try {
    const requests = await prisma.resourceRequest.findMany({
      where: {
        isActive: true,
      },
      include: {
        project: true,
        designation: true,
        requestedBy: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    return { success: true, data: requests };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createResourceRequest(data: {
  projectId: string;
  designationId: string;
  quantity: number;
  experienceYears: number;
  requestedById: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
}) {
  try {
    const validated = ResourceRequestSchema.parse(data);

    const newRequest = await prisma.resourceRequest.create({
      data: {
        projectId: validated.projectId,
        designationId: validated.designationId,
        quantity: validated.quantity,
        experienceYears: validated.experienceYears,
        requestedById: validated.requestedById,
        priority: validated.priority,
        status: ApprovalStatus.PENDING,
      },
    });

    revalidatePath("/dashboard/tmg/requests");
    return { success: true, data: newRequest };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function approveResourceRequest(requestId: string) {
  try {
    const updated = await prisma.resourceRequest.update({
      where: { id: requestId },
      data: {
        status: ApprovalStatus.APPROVED,
      },
    });
    revalidatePath("/dashboard/tmg/requests");
    return { success: true, data: updated };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getProjectAllocations() {
  try {
    const projects = await prisma.project.findMany({
      where: {
        isActive: true,
      },
      include: {
        allocations: {
          where: {
            isActive: true,
            allocationStatus: AllocationStatus.PROJECT,
          },
          include: {
            employee: {
              include: {
                designation: true,
              },
            },
          },
        },
        deliveryManager: true,
      },
      orderBy: {
        name: "asc",
      },
    });
    const serialized = projects.map(proj => ({
      ...proj,
      allocations: proj.allocations.map(alloc => ({
        ...alloc,
        allocationPercentage: Number(alloc.allocationPercentage)
      }))
    }));
    return { success: true, data: serialized };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getAllEmployees() {
  try {
    const employees = await prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: {
          some: {
            role: {
              name: "Employee",
            },
          },
        },
      },
      include: {
        department: true,
        designation: true,
        employeeAllocations: {
          where: {
            isActive: true,
          },
          include: {
            project: true,
            reportingManager: true,
          },
        },
      },
      orderBy: {
        firstName: "asc",
      },
    });
    const serialized = employees.map(emp => ({
      ...emp,
      employeeAllocations: emp.employeeAllocations.map(alloc => ({
        ...alloc,
        allocationPercentage: Number(alloc.allocationPercentage)
      }))
    }));
    return { success: true, data: serialized };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
