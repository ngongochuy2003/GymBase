namespace GymBase.TestDoubles;

/// <summary>Đồng hồ cho test: chạy theo giờ thật cho tới khi <see cref="CoDinh"/> được đặt.</summary>
public sealed class DongHoThu : TimeProvider
{
    public DateTimeOffset? CoDinh { get; set; }

    public override DateTimeOffset GetUtcNow() => CoDinh ?? System.GetUtcNow();
}
