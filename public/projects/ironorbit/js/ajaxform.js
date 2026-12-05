
$(document).ready(function() {
   $('#error').css({'opacity':'0.01'});
   $('#thanks').css({'opacity':'0.01','margin-top':'27', 'font-weight':'normal', 'font-family':'proxima_nova_rgbold'}); 
});

function verify()
{
    var serializedValues = jQuery("#form").serialize();

    jQuery.ajax({ 
        type: 'POST',url:"mail.php",
        data: serializedValues,
        success:function(result) {
     
            if(result)
            {
                $('#error').css({'opacity':'0.01'});
                $('#thanks').css({'opacity':'1'});
                $('#thanks').fadeIn(1000, 1).delay(2000).fadeTo(1000,0.01);
				
                jQuery('#form').trigger("reset");
				window.location = $("input[name=redirect]").val();
                return true;
            } else {
                $('#error').css({'color':'red', 'opacity':'1'});
                $('#error').delay(3000).fadeTo(1000,0.01);
            }
        }
    });
   return false;
}