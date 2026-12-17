import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { BmsLaborUnitPrice, BmsLaborUnitPriceCreateInput, BmsLaborUnitPriceUpdateInput } from '@ssoo/types/bms';
import { DatabaseService } from '../../../database/database.service.js';
import { LABOR_UNIT_PRICE_MAX_AMOUNT } from './dto/labor-unit-price.dto.js';

export const LABOR_GRADE_CODE_GROUP = 'labor_grade';

interface LaborUnitPriceRow {
  id: bigint;
  year: number;
  laborGradeCode: string;
  standardCostAmount: bigint;
  siPriceAmount: bigint;
  memo: string | null;
  updatedAt: Date;
}

function hasPrismaCode(error: unknown, code: string): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === code);
}

@Injectable()
export class LaborUnitPriceService {
  constructor(private readonly db: DatabaseService) {}

  async list(yearText?: string): Promise<BmsLaborUnitPrice[]> {
    const year = yearText === undefined || yearText === '' ? undefined : this.parseYearText(yearText);
    const rows = await this.db.client.bmsLaborUnitPrice.findMany({
      where: year === undefined ? {} : { year },
      orderBy: [{ year: 'desc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.toResponse(row));
  }

  async create(input: BmsLaborUnitPriceCreateInput, actorId: bigint): Promise<BmsLaborUnitPrice> {
    const year = this.parseYear(input.year);
    const laborGradeCode = input.laborGradeCode.trim();
    const amounts = this.parseAmounts(input);
    const grade = await this.db.client.cmCode.findFirst({
      where: { codeGroup: LABOR_GRADE_CODE_GROUP, codeValue: laborGradeCode, isActive: true },
      select: { id: true },
    });
    if (!grade) {
      throw new BadRequestException('업무 코드에 등록된 활성 인력등급을 선택하세요.');
    }
    try {
      const row = await this.db.client.bmsLaborUnitPrice.create({
        data: { year, laborGradeCode, ...amounts, memo: this.normalizeMemo(input.memo), createdBy: actorId, updatedBy: actorId },
      });
      return this.toResponse(row);
    } catch (error: unknown) {
      if (hasPrismaCode(error, 'P2002')) {
        throw new ConflictException(`${year}년 ${laborGradeCode} 단가가 이미 등록되어 있습니다. 기존 단가를 수정하세요.`);
      }
      throw error;
    }
  }

  async update(id: string, input: BmsLaborUnitPriceUpdateInput, actorId: bigint): Promise<BmsLaborUnitPrice> {
    const key = this.parseId(id);
    const amounts = this.parseAmounts(input);
    try {
      const row = await this.db.client.bmsLaborUnitPrice.update({
        where: { id: key },
        data: { ...amounts, memo: this.normalizeMemo(input.memo), updatedBy: actorId },
      });
      return this.toResponse(row);
    } catch (error: unknown) {
      if (hasPrismaCode(error, 'P2025')) throw new NotFoundException('내부인력 단가를 찾을 수 없습니다.');
      throw error;
    }
  }

  async remove(id: string): Promise<{ id: string }> {
    const key = this.parseId(id);
    try {
      await this.db.client.bmsLaborUnitPrice.delete({ where: { id: key } });
    } catch (error: unknown) {
      if (hasPrismaCode(error, 'P2025')) throw new NotFoundException('내부인력 단가를 찾을 수 없습니다.');
      throw error;
    }
    return { id };
  }

  private parseYearText(value: string): number {
    if (!/^\d{4}$/.test(value)) throw new BadRequestException('2000년부터 2100년 사이의 4자리 연도를 입력하세요.');
    return this.parseYear(Number(value));
  }

  private parseYear(year: number): number {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new BadRequestException('2000년부터 2100년 사이의 4자리 연도를 입력하세요.');
    }
    return year;
  }

  private parseAmounts(input: BmsLaborUnitPriceUpdateInput): { standardCostAmount: bigint; siPriceAmount: bigint } {
    const check = (value: number, label: string) => {
      if (!Number.isSafeInteger(value) || value < 0 || value > LABOR_UNIT_PRICE_MAX_AMOUNT) {
        throw new BadRequestException(`${label}는 0 이상 1,000억 원 이하의 정수(원/M·M)로 입력하세요.`);
      }
      return BigInt(value);
    };
    return { standardCostAmount: check(input.standardCostAmount, '표준원가'), siPriceAmount: check(input.siPriceAmount, 'SI판가') };
  }

  private normalizeMemo(memo: string | undefined): string | null {
    const value = memo?.trim();
    return value ? value : null;
  }

  private parseId(id: string): bigint {
    if (!/^[1-9]\d*$/.test(id) || BigInt(id) > 9223372036854775807n) {
      throw new BadRequestException('유효하지 않은 내부인력 단가 ID입니다.');
    }
    return BigInt(id);
  }

  private toResponse(row: LaborUnitPriceRow): BmsLaborUnitPrice {
    return {
      id: row.id.toString(),
      year: row.year,
      laborGradeCode: row.laborGradeCode,
      standardCostAmount: Number(row.standardCostAmount),
      siPriceAmount: Number(row.siPriceAmount),
      memo: row.memo,
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
