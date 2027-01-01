using Amazon;
using Amazon.Runtime;
using Amazon.S3;
using GymBase.BLFile.BLFiles;
using GymBase.BLFile.BLKiemDuyet;
using GymBase.BLFile.BLProcessing;
using GymBase.BLFile.BLStorage;
using GymBase.ModuleContracts.KiemDuyet;
using GymBase.ModuleContracts.TepTin;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace GymBase.BLFile;

public static class FileBusinessExtensions
{
    public static IServiceCollection AddFileBusiness(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        // 1. Cấu hình StorageOptions và ModerationOptions
        services.Configure<StorageOptions>(configuration.GetSection(StorageOptions.SectionName));
        services.Configure<ModerationOptions>(configuration.GetSection(ModerationOptions.SectionName));

        // 2. Image Processing
        services.AddSingleton<IImageProcessor, SkiaImageProcessor>();
        services.AddSingleton<IVideoThumbnailer, FfmpegVideoThumbnailer>();

        // 3. Storage Providers
        services.AddSingleton<LocalFileStorage>();

        services.AddSingleton<IAmazonS3>(sp =>
        {
            var options = sp.GetRequiredService<IOptions<StorageOptions>>().Value;
            var s3Config = new AmazonS3Config();

            if (!string.IsNullOrWhiteSpace(options.ServiceUrl))
            {
                s3Config.ServiceURL = options.ServiceUrl;
                s3Config.ForcePathStyle = options.ForcePathStyle;
            }
            else
            {
                s3Config.RegionEndpoint = RegionEndpoint.GetBySystemName(options.Region);
            }

            AWSCredentials credentials = !string.IsNullOrWhiteSpace(options.AccessKey) && !string.IsNullOrWhiteSpace(options.SecretKey)
                ? new BasicAWSCredentials(options.AccessKey, options.SecretKey)
                : new AnonymousAWSCredentials();

            return new AmazonS3Client(credentials, s3Config);
        });

        services.AddSingleton<S3FileStorage>();
        services.AddSingleton<IStorageResolver, StorageResolver>();

        // 4. File Services
        services.AddScoped<ITepTinService, TepTinService>();
        services.AddScoped<TepTinXuLyService>();
        services.AddHostedService<TepTinXuLyWorker>();
        services.AddScoped<TepTinDonDepService>();
        services.AddScoped<ITepTaiKhoanDaXoa>(sp => sp.GetRequiredService<TepTinDonDepService>());
        services.AddHostedService<TepTinDonDepWorker>();
        services.AddScoped<IFileLienKet>(sp => sp.GetRequiredService<ITepTinService>());
        services.AddScoped<IFileUrlProvider>(sp => sp.GetRequiredService<ITepTinService>());
        services.AddScoped<IChungChiPtLienKet, ChungChiPtService>();
        services.AddScoped<IAnhDaiDienLienKet, AnhDaiDienService>();

        // 5. Moderation AI & Worker
        services.AddSingleton<IContentModerator, HttpContentModerator>();
        services.AddScoped<IKiemDuyetService, KiemDuyetService>();
        services.AddScoped<KiemDuyetXuLyService>();
        services.AddHostedService<KiemDuyetWorker>();

        return services;
    }
}
