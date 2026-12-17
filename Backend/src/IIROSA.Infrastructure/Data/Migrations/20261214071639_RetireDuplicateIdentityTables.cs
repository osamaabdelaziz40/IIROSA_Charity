using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IIROSA.Infrastructure.Data.Migrations
{
    /// <summary>
    /// Drops the empty dbo duplicates of the identity tables.
    ///
    /// ApplicationRole / ApplicationUserRoles / ApplicationUser leak into this context's model
    /// only through navigations (Mission.AssignedUser → ApplicationUser.UserRoles → Role). Left
    /// to convention they mapped to dbo.ApplicationRole / dbo.ApplicationUserRoles /
    /// dbo.ApplicationUser — empty copies that drifted behind the entities while the live rows
    /// stayed in the identity schema tables owned by AppIdentityDbContext. All three entities are
    /// now remapped to the identity tables with ExcludeFromMigrations (see
    /// ApplicationDbContext.OnModelCreating), so this context no longer manages them.
    ///
    /// The drops are hand-written: ExcludeFromMigrations also removes the tables from the
    /// migration differ's view, so the scaffold produces no DropTable of its own — the same
    /// reason dbo.ApplicationUser was left orphaned by Epic17_HqTransfers. Guards keep the
    /// migration idempotent on databases where a duplicate was already cleaned manually.
    /// ApplicationUserRoles goes first: it is the only object holding FKs into the other two.
    ///
    /// Down is intentionally empty: the dropped tables were stale empty duplicates, and the
    /// identity context owns the real ones. Rolling back recreates nothing.
    /// </summary>
    public partial class RetireDuplicateIdentityTables : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                @"IF OBJECT_ID(N'dbo.ApplicationUserRoles', N'U') IS NOT NULL
                    DROP TABLE dbo.ApplicationUserRoles;");

            migrationBuilder.Sql(
                @"IF OBJECT_ID(N'dbo.ApplicationRole', N'U') IS NOT NULL
                    DROP TABLE dbo.ApplicationRole;");

            migrationBuilder.Sql(
                @"IF OBJECT_ID(N'dbo.ApplicationUser', N'U') IS NOT NULL
                    DROP TABLE dbo.ApplicationUser;");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // No-op by design — see class summary.
        }
    }
}
