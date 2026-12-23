import { EVIDENCE_TEMPLATES } from "./evidence-templates";
import { Public } from "../common/decorators/public.decorator";
import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  ParseUUIDPipe,
  ParseIntPipe,
  Query,
  Req,
  Res,
  UseGuards,
  Header,
  BadRequestException,
  PipeTransform,
  Injectable,
} from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { Response } from "express";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { PaywallGuard } from "./paywall.guard";
import { TeacherEditableService } from "./editable.service";
import { PdfService } from "../pdf/pdf.service";
import { SchemeOfWorkService } from "./sow.service";
import { TeacherProductivityAccess } from "./productivity-access.service";
@Injectable()
class DocumentBody implements PipeTransform {
  transform(value: any) {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      JSON.stringify(value).length > 400000
    )
      throw new BadRequestException("Invalid document payload.");
    return value;
  }
}
@Controller("teacher")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class TeacherEditableController {
  constructor(
    private readonly docs: TeacherEditableService,
    private readonly pdf: PdfService,
    private readonly sow: SchemeOfWorkService,
    private readonly access: TeacherProductivityAccess,
  ) {}
  @Get("productivity/capabilities")
  @Public()
  @Roles()
  @Header("Cache-Control", "no-store")
  async capabilities() {
    return this.docs.capabilities();
  }
  @Get("productivity/classes")
  classes(@Req() r: any) {
    return this.access.classes(r.user.id);
  }
  @Get("productivity/profile")
  profile(@Req() r: any) {
    return this.access.profile(r.user.id);
  }
  @Patch("productivity/profile")
  updateProfile(@Req() r: any, @Body() body: unknown) {
    return this.access.updateProfile(r.user.id, body);
  }
  @Get("timetable")
  @Header("Cache-Control","private, no-store")
  timetable(@Req() r: any, @Query() q: any) {
    return this.docs.getTimetable(r.user.id, q);
  }
  @Post("timetable") saveTimetable(@Req() r: any, @Body(DocumentBody) b: any) {
    return this.docs.saveTimetable(r.user.id, b);
  }
  @Get("timetable/pdf")
  @UseGuards(PaywallGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async timetablePdf(@Req() r: any, @Query() q: any, @Res() res: Response) {
    return this.download(r.user.id, "timetable", undefined, q, res);
  }
  @Patch("sow/:id") editScheme(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(DocumentBody) b: any,
  ) {
    return this.docs.editScheme(r.user.id, id, b);
  }
  @Get("sow/:id/word")
  @UseGuards(PaywallGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async word(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const row = await this.sow.getById(id, r.user.id),
      teacher = await this.access.teacher(r.user.id);
    res.set({
      "Content-Type": "application/msword",
      "Content-Disposition": `attachment; filename="SoW-${id}.doc"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.send(await this.pdf.sowHtml(row, teacher));
  }
  @Get("lesson-plan") plans(@Req() r: any, @Query() q: any) {
    return this.docs.list(r.user.id, "plans", q);
  }
  @Post("lesson-plan/generate")
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  generatePlan(@Req() r: any, @Body(DocumentBody) b: any) {
    return this.docs.generatePlan(r.user.id, b);
  }
  @Get("lesson-plan/:id") plan(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.docs.plan(r.user.id, id);
  }
  @Patch("lesson-plan/:id") editPlan(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(DocumentBody) b: any,
  ) {
    return this.docs.editPlan(r.user.id, id, b);
  }
  @Get("lesson-plan/:id/pdf")
  @UseGuards(PaywallGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async planPdf(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    return this.download(r.user.id, "plans", id, {}, res);
  }
  @Get("records/:week") records(
    @Req() r: any,
    @Param("week", ParseIntPipe) week: number,
    @Query() q: any,
  ) {
    return this.docs.records(r.user.id, week, q);
  }
  @Post("records/:week") saveRecords(
    @Req() r: any,
    @Param("week", ParseIntPipe) week: number,
    @Body(DocumentBody) b: any,
  ) {
    return this.docs.saveRecords(r.user.id, week, b);
  }
  @Patch("records/:week/check") check(
    @Req() r: any,
    @Param("week", ParseIntPipe) week: number,
    @Body(DocumentBody) b: any,
  ) {
    return this.docs.reportHod(r.user.id, week, b);
  }
  @Get("records/:week/suggestions") suggestions(
    @Req() r: any,
    @Query() q: any,
  ) {
    return this.docs.suggestions(r.user.id, q);
  }
  @Get("records/:week/pdf")
  @UseGuards(PaywallGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async recordsPdf(
    @Req() r: any,
    @Param("week", ParseIntPipe) week: number,
    @Query() q: any,
    @Res() res: Response,
  ) {
    return this.download(r.user.id, "records", String(week), q, res);
  }
  @Get("lesson-note") notes(@Req() r: any) {
    return this.docs.list(r.user.id, "notes");
  }
  @Post("lesson-note") createNote(@Req() r: any, @Body(DocumentBody) b: any) {
    return this.docs.saveNote(r.user.id, b);
  }
  @Patch("lesson-note/:id") editNote(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(DocumentBody) b: any,
  ) {
    return this.docs.saveNote(r.user.id, b, id);
  }
  @Get("lesson-note/:id/pdf")
  @UseGuards(PaywallGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async notePdf(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    return this.download(r.user.id, "notes", id, {}, res);
  }
  @Get("conduct") conduct(@Req() r: any) {
    return this.docs.list(r.user.id, "conduct");
  }
  @Post("conduct") createConduct(@Req() r: any, @Body(DocumentBody) b: any) {
    return this.docs.saveConduct(r.user.id, b);
  }
  @Patch("conduct/:id") editConduct(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(DocumentBody) b: any,
  ) {
    return this.docs.saveConduct(r.user.id, b, id);
  }
  @Get("conduct/pdf")
  @UseGuards(PaywallGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async conductPdf(@Req() r: any, @Res() res: Response) {
    return this.download(r.user.id, "conduct", undefined, {}, res);
  }
  @Get("productivity/evidence/templates") templates() {
    return EVIDENCE_TEMPLATES;
  }
  @Get("productivity/evidence/:id")
  @Header("Cache-Control","private, no-store")
  evidenceRecord(@Req() r:any,@Param("id",ParseUUIDPipe) id:string){return this.docs.evidenceRecord(r.user.id,id);}
  @Get("productivity/evidence/:id/pdf")
  @UseGuards(PaywallGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  evidencePdf(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    return this.download(r.user.id, "evidence", id, {}, res);
  }
  @Get("productivity/evidence")
  @Header("Cache-Control","private, no-store") evidence(@Req() r: any, @Query() q: any) {
    return this.docs.list(r.user.id, "evidence", q);
  }
  @Post("productivity/evidence") createEvidence(
    @Req() r: any,
    @Body(DocumentBody) b: any,
  ) {
    return this.docs.saveEvidence(r.user.id, b);
  }
  @Patch("productivity/evidence/:id") editEvidence(
    @Req() r: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(DocumentBody) b: any,
  ) {
    return this.docs.saveEvidence(r.user.id, b, id);
  }
  @Delete("productivity/:kind/:id") remove(
    @Req() r: any,
    @Param("kind") kind: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.docs.remove(r.user.id, kind, id);
  }
  private async download(
    id: number,
    kind: string,
    docId: string | undefined,
    q: any,
    res: Response,
  ) {
    const data = await this.docs.document(id, kind, docId, q);
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Teacher-${kind}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.send(
      await this.pdf.generateTeacherDocument(data, kind === "timetable"),
    );
  }
}
