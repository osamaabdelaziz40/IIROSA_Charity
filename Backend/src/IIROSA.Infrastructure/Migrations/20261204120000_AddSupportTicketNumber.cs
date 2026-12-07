using IIROSA.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IIROSA.Infrastructure.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20261204120000_AddSupportTicketNumber")]
public partial class AddSupportTicketNumber : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<long>(
            name: "TicketNumber",
            schema: "IIROSA",
            table: "SupportTicket",
            type: "bigint",
            nullable: false)
            .Annotation("SqlServer:Identity", "1, 1");

        migrationBuilder.CreateIndex(
            name: "IX_SupportTicket_TicketNumber",
            schema: "IIROSA",
            table: "SupportTicket",
            column: "TicketNumber",
            unique: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(
            name: "IX_SupportTicket_TicketNumber",
            schema: "IIROSA",
            table: "SupportTicket");

        migrationBuilder.DropColumn(
            name: "TicketNumber",
            schema: "IIROSA",
            table: "SupportTicket");
    }
}
