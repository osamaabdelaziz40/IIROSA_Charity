using System.ComponentModel.DataAnnotations;

namespace IIROSA.Application.DTOs.TechnicalSupport;

public class ReopenTicketDto
{
    [Required]
    [MinLength(3)]
    [MaxLength(2000)]
    public string Reason { get; set; } = string.Empty;
}
