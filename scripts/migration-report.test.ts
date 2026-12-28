import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { renderMigrations } from '../skills/new-project/scripts/new-project.ts'
import { loadShared, loadStacks } from '../stacks/registry.ts'
import {
  isMigration,
  type MigrationRules,
  report,
  risksIn,
} from '../stacks/shared/database/skeleton/tools/migration-report.ts'

const STACKS_DIR = join(import.meta.dirname, '..', 'stacks')

// Each core's rules as new-project writes them to tools/migrations.json.
const rulesOf = async (id: string): Promise<MigrationRules> => {
  const stacks = await loadStacks(STACKS_DIR, await loadShared(STACKS_DIR))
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

const UNIQUE = '既有的資料表加唯一鍵：舊資料不能有重複的值，否則套用時失敗'
const FOREIGN_KEY = '既有的資料表加外鍵：舊資料參照的資料都要存在，否則套用時失敗'

// What `dotnet ef migrations add` wrote for keys. A table the migration creates has no rows yet: its
// keys are not listed, also when one comes after it (two new tables that point at each other).
const EF_NEW_TABLES_WITH_KEYS = `        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "store_id",
                table: "orders",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "cart_items",
                schema: "shop",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    cart_id = table.Column<Guid>(type: "uuid", nullable: false),
                    sku = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cart_items", x => x.id);
                    table.ForeignKey(
                        name: "fk_cart_items_carts_cart_id",
                        column: x => x.cart_id,
                        principalSchema: "shop",
                        principalTable: "carts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "lefts",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    right_id = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lefts", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_orders_store_id",
                table: "orders",
                column: "store_id");

            migrationBuilder.CreateIndex(
                name: "ix_cart_items_cart_id_sku",
                schema: "shop",
                table: "cart_items",
                columns: new[] { "cart_id", "sku" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "fk_lefts_right_right_id",
                table: "lefts",
                column: "right_id",
                principalTable: "rights",
                principalColumn: "id");
`

// The same migration's keys on tables that were there before it.
const EF_KEYS_ON_OLD_TABLES: readonly (readonly [string, string])[] = [
  [
    `            migrationBuilder.AddUniqueConstraint(
                name: "ak_customers_name",
                table: "customers",
                column: "name");`,
    UNIQUE,
  ],
  [
    `            migrationBuilder.CreateIndex(
                name: "ix_orders_code",
                table: "orders",
                column: "code",
                unique: true);`,
    UNIQUE,
  ],
  [
    `            migrationBuilder.CreateIndex(
                name: "ix_carts_label",
                schema: "shop",
                table: "carts",
                column: "label",
                unique: true);`,
    UNIQUE,
  ],
  [
    `            migrationBuilder.AddForeignKey(
                name: "fk_orders_store_store_id",
                table: "orders",
                column: "store_id",
                principalTable: "stores",
                principalColumn: "id");`,
    FOREIGN_KEY,
  ],
  [
    `            migrationBuilder.AddForeignKey(
                name: "fk_carts_store_store_id",
                schema: "shop",
                table: "carts",
                column: "store_id",
                principalTable: "stores",
                principalColumn: "id");`,
    FOREIGN_KEY,
  ],
]

// What `drizzle-kit generate` wrote for the same change.
const DRIZZLE_NEW_TABLES_WITH_KEYS = `CREATE TABLE "shop"."cart_items" (
	"cart_item_id" uuid PRIMARY KEY NOT NULL,
	"cart_id" uuid NOT NULL,
	"sku" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stores" (
	"store_id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "stores_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "store_id" uuid;--> statement-breakpoint
ALTER TABLE "shop"."cart_items" ADD CONSTRAINT "cart_items_cart_id_carts_cart_id_fk" FOREIGN KEY ("cart_id") REFERENCES "shop"."carts"("cart_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_owner_id_customers_customer_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."customers"("customer_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cart_items_cart_id_sku_unique" ON "shop"."cart_items" USING btree ("cart_id","sku");--> statement-breakpoint
CREATE UNIQUE INDEX "stores_owner_id_unique" ON "stores" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "orders_store_id_index" ON "orders" USING btree ("store_id");--> statement-breakpoint`

const DRIZZLE_KEYS_ON_OLD_TABLES: readonly (readonly [string, string])[] = [
  [
    'ALTER TABLE "orders" ADD CONSTRAINT "orders_store_id_stores_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("store_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint',
    FOREIGN_KEY,
  ],
  ['CREATE UNIQUE INDEX "orders_code_unique" ON "orders" USING btree ("code");--> statement-breakpoint', UNIQUE],
  ['CREATE UNIQUE INDEX "carts_label_unique" ON "shop"."carts" USING btree ("label");--> statement-breakpoint', UNIQUE],
  ['ALTER TABLE "customers" ADD CONSTRAINT "customers_name_unique" UNIQUE("name");', UNIQUE],
  [
    'ALTER TABLE "shop"."carts" ADD CONSTRAINT "carts_store_id_stores_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("store_id") ON DELETE no action ON UPDATE no action;',
    FOREIGN_KEY,
  ],
]

test('a key added to a table that has rows is listed, not one of a table the migration creates', async () => {
  const dotnet = await rulesOf('dotnet')
  assert.deepEqual(risksIn(EF_NEW_TABLES_WITH_KEYS, dotnet), [])
  for (const [call, means] of EF_KEYS_ON_OLD_TABLES) {
    assert.deepEqual(risksIn(`${EF_NEW_TABLES_WITH_KEYS}\n${call}`, dotnet), [means], call)
  }
  const efAll = [EF_NEW_TABLES_WITH_KEYS, ...EF_KEYS_ON_OLD_TABLES.map(([call]) => call)].join('\n')
  assert.deepEqual(risksIn(efAll, dotnet), [UNIQUE, FOREIGN_KEY])
  // The table is found by its whole name: creating orders_archive does not make orders new.
  const archive = 'migrationBuilder.CreateTable(\n                name: "orders_archive",\n'
  assert.deepEqual(risksIn(`${archive}${EF_KEYS_ON_OLD_TABLES[1]?.[0]}`, dotnet), [UNIQUE])

  const hono = await rulesOf('hono')
  assert.deepEqual(risksIn(DRIZZLE_NEW_TABLES_WITH_KEYS, hono), [])
  for (const [statement, means] of DRIZZLE_KEYS_ON_OLD_TABLES) {
    assert.deepEqual(risksIn(`${DRIZZLE_NEW_TABLES_WITH_KEYS}\n${statement}`, hono), [means], statement)
  }
  const drizzleAll = [DRIZZLE_NEW_TABLES_WITH_KEYS, ...DRIZZLE_KEYS_ON_OLD_TABLES.map(([s]) => s)].join('\n')
  assert.deepEqual(risksIn(drizzleAll, hono), [UNIQUE, FOREIGN_KEY])
  // And by its schema: a new shop.carts does not make public.carts new.
  const shopCarts = 'CREATE TABLE "shop"."carts" (\n\t"cart_id" uuid PRIMARY KEY NOT NULL\n);\n'
  assert.deepEqual(risksIn(`${shopCarts}CREATE UNIQUE INDEX "carts_label_unique" ON "carts" USING btree ("label");`, hono), [UNIQUE])
})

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
      '  沒有刪改資料或要先處理舊資料的寫法',
      'services/core/drizzle/0000_init.sql（修改）',
      '  ⚠ 修改已經存在的 migration：套用過的資料庫不會再跑它，兩邊的資料表從此不同',
      'services/core/drizzle/0001_orders.sql（刪除）',
      '  ⚠ 刪除已經存在的 migration：套用過的資料庫不會再跑它，兩邊的資料表從此不同',
    ].join('\n'),
  )
  assert.equal(report([{ path: 'services/core/src/app.ts', status: 'added' }], rules, read), '沒有新增、修改或刪除的 migration。')
})
