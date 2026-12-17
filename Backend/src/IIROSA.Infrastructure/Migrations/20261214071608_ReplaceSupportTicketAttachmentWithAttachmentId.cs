using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IIROSA.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ReplaceSupportTicketAttachmentWithAttachmentId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // NOTE: the scaffold also emitted Drop/AddForeignKey on ApplicationUserRoles —
            // drift from the Framework.Identity surrogate-key change, owned by that work
            // stream and deliberately not applied here. This migration stays surgical.

            migrationBuilder.DropColumn(
                name: "AttachmentFileName",
                schema: "IIROSA",
                table: "SupportTicket");

            migrationBuilder.DropColumn(
                name: "AttachmentFilePath",
                schema: "IIROSA",
                table: "SupportTicket");

            migrationBuilder.DropColumn(
                name: "AttachmentFileSize",
                schema: "IIROSA",
                table: "SupportTicket");

            migrationBuilder.AddColumn<Guid>(
                name: "AttachmentId",
                schema: "IIROSA",
                table: "SupportTicket",
                type: "uniqueidentifier",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AttachmentId",
                schema: "IIROSA",
                table: "SupportTicket");

            migrationBuilder.AddColumn<string>(
                name: "AttachmentFileName",
                schema: "IIROSA",
                table: "SupportTicket",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AttachmentFilePath",
                schema: "IIROSA",
                table: "SupportTicket",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "AttachmentFileSize",
                schema: "IIROSA",
                table: "SupportTicket",
                type: "bigint",
                nullable: true);
        }
    }
}
