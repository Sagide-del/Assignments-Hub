import { IndependentGenerationGuard } from './independent-generation.guard';
import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  Req,
  Res,
  UseGuards,
  Header,
} from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { Response } from "express";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { PaywallGuard } from "./paywall.guard";
import { SchemeOfWorkService } from "./sow.service";
import { GenerateSowDto } from "./dto/productivity.dto";
import { TeacherProductivityAccess } from "./productivity-access.service";
import { PdfService } from "../pdf/pdf.service";
@Controller("teacher/sow")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class SowController {
  constructor(
    private readonly service: SchemeOfWorkService,
    private readonly pdf: PdfService,
    private readonly access: TeacherProductivityAccess,
  ) {}
  @Post("generate")
  @UseGuards(IndependentGenerationGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Header("Cache-Control", "no-store")
  generate(@Req() req: any, @Body() dto: GenerateSowDto) {
    return this.service.generate(req.user.id, dto);
  }
  @Get() @Header("Cache-Control", "no-store") list(@Req() req: any) {
    return this.service.listForTeacher(req.user.id);
  }
  @Get(":id") @Header("Cache-Control", "no-store") get(
    @Req() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.service.getById(id, req.user.id);
  }
  @Get(":id/pdf")
  @UseGuards(PaywallGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async download(
    @Req() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const row = await this.service.getById(id, req.user.id);
    const teacher = await this.access.teacher(req.user.id);
    const buffer = await this.pdf.generateSoWPdf(row, teacher);
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="SoW-${row.id}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.send(buffer);
  }
}
