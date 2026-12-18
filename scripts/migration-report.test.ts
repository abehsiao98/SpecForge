import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { renderMigrations } from '../skills/init/scripts/init.ts'
import { loadFrame, loadStacks } from '../stacks/registry.ts'
import {
  isMigration,
  type MigrationRules,
  report,
  risksIn,
} from '../stacks/frame/skeleton/tools/migration-report.ts'

const STACKS_DIR = join(import.meta.dirname, '..', 'stacks')

// Each core's rules as init writes them to tools/migrations.json.
const rulesOf = async (id: string): Promise<MigrationRules> => {
  const stacks = await loadStacks(STACKS_DIR, await loadFrame(STACKS_DIR))
  const core = stacks.filter((s) => s.end === 'core' && s.id === id)
  const [rules] = JSON.parse(renderMigrations(core)) as MigrationRules[]
  assert.ok(rules, `core/${id} declares its migrations`)
  return rules
}

// What `dotnet ef migrations add` wrote for a dropped column, a required and an optional new column:
// its Down undoes them, and is no change of its own.
const EF_DROP_AND_ADD = `using Microsoft.EntityFrameworkCore.Migrations;

namespace Shop.Infrastructure.Data.Migrations
{
    public partial class Risky2 : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "note",
                table: "probe_orders");

            migrationBuilder.AddColumn<int>(
                name: "rank",
                table: "probe_orders",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "remark",
                table: "probe_orders",
                type: "text",
                nullable: true);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "rank",
                table: "probe_orders");

            migrationBuilder.AddColumn<string>(
                name: "note",
                table: "probe_orders",
                type: "text",
                nullable: false,
                defaultValue: "");
        }
    }
}
`

const EF_DROP_TABLE_RENAME_ALTER = `        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "probe_order_line");

            migrationBuilder.RenameTable(
                name: "probe_order",
                newName: "probe_orders");

            migrationBuilder.AlterColumn<int>(
                name: "status",
                table: "probe_orders",
                type: "integer",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
        }
`

const EF_NEW_TABLES = `        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "probe_order",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_probe_order", x => x.id);
                });

            migrationBuilder.AddColumn<string>(
                name: "remark",
                table: "customer",
                type: "text",
                nullable: true);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "probe_order");
        }
`

// What `drizzle-kit generate` wrote for the same kinds of change.
const DRIZZLE_RISKY = `ALTER TABLE "good" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "good" CASCADE;--> statement-breakpoint
ALTER TABLE "bad" ALTER COLUMN "parent_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bad" ALTER COLUMN "version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "bad_parent" ADD COLUMN "note" text NOT NULL;--> statement-breakpoint
ALTER TABLE "bad_parent" ADD COLUMN "remark" text;--> statement-breakpoint
ALTER TABLE "bad" DROP COLUMN "seen_at";`

const DRIZZLE_NEW_TABLES = `CREATE TABLE "good" (
	"id" uuid PRIMARY KEY NOT NULL,
	"parent_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "good" ADD CONSTRAINT "good_parent_id_bad_parent_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."bad_parent"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "good_parent_id_index" ON "good" USING btree ("parent_id");--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "remark" text;`

test('dotnet: what loses data or needs a value for old rows is listed; Down is not', async () => {
  const rules = await rulesOf('dotnet')
  assert.deepEqual(risksIn(EF_DROP_AND_ADD, rules), [
    '刪除欄位：欄位裡的資料一起刪掉',
    '既有的資料表加必填欄位：舊資料要補值（沒寫就補 0 或空字串）',
  ])
  assert.deepEqual(risksIn(EF_DROP_TABLE_RENAME_ALTER, rules), [
    '刪除資料表：表裡的資料一起刪掉',
    '改資料表或欄位的名稱：還用舊名稱的查詢會失敗',
    '改欄位的型別、長度或必填：舊資料可能轉不過去，或要先補值',
  ])
  assert.deepEqual(risksIn(EF_NEW_TABLES, rules), [])
})

test('hono: what loses data or needs a value for old rows is listed', async () => {
  const rules = await rulesOf('hono')
  assert.deepEqual(risksIn(DRIZZLE_RISKY, rules), [
    '刪除資料表：表裡的資料一起刪掉',
    '刪除欄位：欄位裡的資料一起刪掉',
    '改欄位的型別：舊資料可能轉不過去',
    '選填欄位改成必填：舊資料裡沒有值的要先補值',
    '既有的資料表加必填欄位：舊資料要補值，否則套用時失敗',
  ])
  assert.deepEqual(risksIn('ALTER TABLE "a" RENAME COLUMN "x" TO "y";', rules), [
    '改資料表或欄位的名稱：還用舊名稱的查詢會失敗',
  ])
  assert.deepEqual(risksIn('ALTER TABLE "a" RENAME TO "b";', rules), ['改資料表或欄位的名稱：還用舊名稱的查詢會失敗'])
  assert.deepEqual(risksIn(DRIZZLE_NEW_TABLES, rules), [])
  // What drizzle-kit writes for a required column with a default: the old rows take the default.
  assert.deepEqual(risksIn('ALTER TABLE "products" ADD COLUMN "code" integer DEFAULT 0 NOT NULL;', rules), [
    '既有的資料表加必填欄位：舊資料都填入預設值，確認這個值對它們是對的',
  ])
})

test('only the migrations count, not what the tool writes beside them', async () => {
  const dotnet = await rulesOf('dotnet')
  const migrations = 'services/core/Api/Infrastructure/Data/Migrations'
  assert.ok(isMigration(`${migrations}/20261218010203_AddOrders.cs`, dotnet))
  assert.ok(!isMigration(`${migrations}/20261218010203_AddOrders.Designer.cs`, dotnet))
  assert.ok(!isMigration(`${migrations}/AppDbContextModelSnapshot.cs`, dotnet))
  assert.ok(!isMigration('services/core/Api/Infrastructure/Data/AppDbContext.cs', dotnet))
  const hono = await rulesOf('hono')
  assert.ok(isMigration('services/core/drizzle/0001_add_orders.sql', hono))
  assert.ok(!isMigration('services/core/drizzle/meta/_journal.json', hono))
  assert.ok(!isMigration('services/core/drizzle/meta/0001_snapshot.json', hono))
})

test('the report lists each migration, and a changed or removed one as a danger of its own', async () => {
  const rules = [await rulesOf('hono')]
  const files: Readonly<Record<string, string>> = {
    'services/core/drizzle/0002_risky.sql': DRIZZLE_RISKY,
    'services/core/drizzle/0003_tables.sql': DRIZZLE_NEW_TABLES,
  }
  const read = (path: string): string => files[path] ?? assert.fail(`read ${path}`)
  const text = report(
    [
      { path: 'services/core/drizzle/0002_risky.sql', status: 'added' },
      { path: 'services/core/drizzle/0003_tables.sql', status: 'added' },
      { path: 'services/core/drizzle/0000_init.sql', status: 'changed' },
      { path: 'services/core/drizzle/0001_orders.sql', status: 'removed' },
      { path: 'services/core/drizzle/meta/_journal.json', status: 'changed' },
      { path: 'services/core/src/app.ts', status: 'changed' },
    ],
    rules,
    read,
  )
  assert.equal(
    text,
    [
      'services/core/drizzle/0002_risky.sql（新增）',
      '  ⚠ 刪除資料表：表裡的資料一起刪掉',
      '  ⚠ 刪除欄位：欄位裡的資料一起刪掉',
      '  ⚠ 改欄位的型別：舊資料可能轉不過去',
      '  ⚠ 選填欄位改成必填：舊資料裡沒有值的要先補值',
      '  ⚠ 既有的資料表加必填欄位：舊資料要補值，否則套用時失敗',
      'services/core/drizzle/0003_tables.sql（新增）',
      '  沒有刪改資料或要替舊資料補值的寫法',
      'services/core/drizzle/0000_init.sql（修改）',
      '  ⚠ 修改已經存在的 migration：套用過的資料庫不會再跑它，兩邊的資料表從此不同',
      'services/core/drizzle/0001_orders.sql（刪除）',
      '  ⚠ 刪除已經存在的 migration：套用過的資料庫不會再跑它，兩邊的資料表從此不同',
    ].join('\n'),
  )
  assert.equal(report([{ path: 'services/core/src/app.ts', status: 'added' }], rules, read), '沒有新增、修改或刪除的 migration。')
})
