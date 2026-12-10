using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using MailHub.Application.Workspace;

namespace MailHub.Infrastructure.Security;

// The login keychain owns the wrapping key. SQLite only stores authenticated envelopes.
public sealed class MacKeychainSecretProtector : ISecretProtector
{
    private const string Security = "/System/Library/Frameworks/Security.framework/Security";
    private const int ItemNotFound = -25300;
    private const int DuplicateItem = -25299;
    private static readonly byte[] Service = Encoding.UTF8.GetBytes("com.mailhub.local-vault");
    private static readonly byte[] Account = Encoding.UTF8.GetBytes("wrapping-key-v1");

    public MacKeychainSecretProtector(bool newCatalog)
    {
        if (!OperatingSystem.IsMacOS()) throw new PlatformNotSupportedException();
        var key = ReadKey(newCatalog);
        CryptographicOperations.ZeroMemory(key);
    }

    public byte[] Protect(byte[] value, string purpose)
    {
        var key = ReadKey(false);
        try { return EnvelopeCrypto.Seal(key, value, purpose); }
        finally { CryptographicOperations.ZeroMemory(key); }
    }

    public byte[] Unprotect(byte[] value, string purpose)
    {
        var key = ReadKey(false);
        try { return EnvelopeCrypto.Open(key, value, purpose); }
        finally { CryptographicOperations.ZeroMemory(key); }
    }

    private static byte[] ReadKey(bool allowCreate)
    {
        int status = SecKeychainFindGenericPassword(0, (uint)Service.Length, Service,
            (uint)Account.Length, Account, out uint length, out nint data, 0);
        if (status == 0)
        {
            try
            {
                if (length != 32) throw new CryptographicException("MailHub 钥匙串密钥长度无效");
                var key = new byte[32];
                Marshal.Copy(data, key, 0, key.Length);
                return key;
            }
            finally { SecKeychainItemFreeContent(0, data); }
        }
        if (allowCreate && status == ItemNotFound)
        {
            var key = RandomNumberGenerator.GetBytes(32);
            status = SecKeychainAddGenericPassword(0, (uint)Service.Length, Service,
                (uint)Account.Length, Account, (uint)key.Length, key, 0);
            if (status == 0) return key;
            CryptographicOperations.ZeroMemory(key);
            if (status == DuplicateItem) return ReadKey(false);
        }
        throw new CryptographicException($"无法读取或创建 MailHub 登录钥匙串密钥（OSStatus {status}）。请检查登录钥匙串和访问权限。");
    }

    [DllImport(Security)]
    private static extern int SecKeychainFindGenericPassword(nint keychain, uint serviceLength, byte[] service,
        uint accountLength, byte[] account, out uint length, out nint data, nint item);
    [DllImport(Security)]
    private static extern int SecKeychainAddGenericPassword(nint keychain, uint serviceLength, byte[] service,
        uint accountLength, byte[] account, uint length, byte[] data, nint item);
    [DllImport(Security)]
    private static extern int SecKeychainItemFreeContent(nint attributes, nint data);
}
